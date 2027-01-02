// Flow contract: the Controller reads the existing catalogue profile for its
// authenticated account through the shared Firestore Vault adapter. Reopening
// the adapter retains the same wrapped seed and provider binding. A missing
// profile or a document registered to another account cannot open a wallet.
import { randomUUID } from 'node:crypto'
import { deleteApp, initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { TransactionalFirestoreVaultRepository } from 'sos-sdk-node-ts/transactional-firestore-vault'
import { expect, test } from 'vitest'
import { readRegisteredCatalogueProfile } from '../src/server/registered-catalogue-profile.ts'

test('reopens an existing profile and rejects rows owned by another authenticated account', async () => {
  expect(process.env.FIRESTORE_EMULATOR_HOST).toMatch(/^127\.0\.0\.1:\d+$/u)
  const options = { projectId: 'demo-antifraud-catalogue' }
  const original = initializeApp(options, 'legacy-catalogue-profile')
  const reopened = initializeApp(options, 'registered-catalogue-profile')
  try {
    const owner = randomUUID()
    const foreign = randomUUID()
    const profile = {
      ownerId: owner, profileId: 'catalogue-profile', walletKeyDerivationId: 'fixture-derivation',
      actorDid: 'did:web:catalogue.example:actor', providerDid: 'did:web:provider.example',
      clientId: 'fixture-client', tenantIssuer: 'did:web:provider.example',
      routeContext: { tenantId: 'fixture-tenant', jurisdiction: 'CA-BC', sector: 'animal-care' },
      publicJwks: [], sealedWalletSeed: 'synthetic-ciphertext',
    }
    const oldStore = getFirestore(original).collection('registeredControllerCatalogueProfiles')
    await oldStore.doc(owner).create(profile)
    await oldStore.doc(foreign).create(profile)
    const vault = new TransactionalFirestoreVaultRepository(getFirestore(reopened))
    expect(await readRegisteredCatalogueProfile(vault, owner)).toEqual({ ...profile, id: owner })
    expect(await readRegisteredCatalogueProfile(vault, foreign)).toBeUndefined()
    expect(await readRegisteredCatalogueProfile(vault, randomUUID())).toBeUndefined()
    expect((await oldStore.doc(owner).get()).data()).toEqual(profile)
  } finally {
    await Promise.all([deleteApp(original), deleteApp(reopened)])
  }
})
