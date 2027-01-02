// Flow contract: the assigned host controller reads the previous policy through
// the BFF and updates it once. The committed encrypted records survive reopening
// the shared Firestore Vault. A controller without the assignment cannot read it.
import { createHash, randomUUID } from 'node:crypto'
import { deleteApp, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { createAesGcmProfileSealer } from 'sos-sdk-node-ts/profile-sealer'
import { TransactionalFirestoreVaultRepository } from 'sos-sdk-node-ts/transactional-firestore-vault'
import { expect, test } from 'vitest'
import { handleHostCataloguePublicationPolicy } from '../src/server/host-catalogue-publication-policy.ts'
import { createVaultHostCataloguePublicationPolicyStore } from '../src/server/vault-host-catalogue-publication-policy.ts'

test('retains legacy audit and commits a protected revision from the authorized BFF', async () => {
  expect(process.env.FIRESTORE_EMULATOR_HOST).toMatch(/^127\.0\.0\.1:\d+$/u)
  const configuration = { projectId: 'demo-antifraud-catalogue' }
  const app = initializeApp(configuration, 'catalogue-policy-writer')
  const reopenedApp = initializeApp(configuration, 'catalogue-policy-reader')
  try {
    const firestore = getFirestore(app)
    const scope = { hostDid: `did:web:${randomUUID()}.example`, network: 'test-network', sector: 'research' }
    const id = createHash('sha256').update(JSON.stringify([scope.hostDid, scope.network, scope.sector])).digest('hex')
    const document = firestore.collection('hostCataloguePublicationPolicies').doc(id)
    const audit = document.collection('changes')
    const previous = { allowTenantPublication: false, revision: 1 }
    await document.create({ ...scope, ...previous })
    await audit.doc('1').create({ updated: previous })
    const key = Buffer.alloc(32, 2)
    const open = (client: typeof firestore) => createVaultHostCataloguePublicationPolicyStore(
      new TransactionalFirestoreVaultRepository(client), createAesGcmProfileSealer(key),
    )
    const call = (store: ReturnType<typeof open>, update?: object, authorized = true) =>
      handleHostCataloguePublicationPolicy(new Request('https://controller.example/api/host/catalogue-publication-policy', {
        method: update ? 'PUT' : 'GET',
        ...(update ? { body: JSON.stringify(update) } : {}),
        headers: { authorization: authorized ? 'Bearer host-controller' : 'Bearer another-controller' },
      }), {
        resolveScope: () => scope,
        authorize: async value => value === 'Bearer host-controller' ? { uid: 'host-controller' } : undefined,
        ...store,
      })

    const store = open(firestore)
    expect(await (await call(store)).json()).toEqual(previous)
    const update = { allowTenantPublication: true, revision: 1 }
    const competing = await Promise.all([call(store, update), call(store, update)])
    expect(competing.map(response => response.status).sort()).toEqual([200, 409])
    const reopened = open(getFirestore(reopenedApp))
    expect(await (await call(reopened)).json()).toEqual({ allowTenantPublication: true, revision: 2 })
    expect((await call(reopened, undefined, false)).status).toBe(403)
    expect(await reopened.read({ ...scope, sector: 'animal-care' })).toEqual({ allowTenantPublication: false, revision: 0 })
    expect((await audit.doc('1').get()).data()).toEqual({ updated: previous })
    expect(Object.keys((await document.get()).data()!).sort()).toEqual(['id', 'sealed'])
    expect(Object.keys((await audit.doc('2').get()).data()!).sort()).toEqual(['id', 'sealed'])
    expect((await audit.get()).size).toBe(2)
  } finally {
    await Promise.all([deleteApp(app), deleteApp(reopenedApp)])
  }
})
