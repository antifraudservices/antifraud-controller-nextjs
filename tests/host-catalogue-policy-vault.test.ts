// Flow contract: a Controller reads a historical policy, then saves one revision
// and audit event atomically in the shared Vault. Reopening the Vault retains
// the exact policy, rejects an altered envelope, and isolates other scopes.
import { createHash } from 'node:crypto'
import { expect, test } from 'vitest'
import { createAesGcmProfileSealer } from 'sos-sdk-node-ts/profile-sealer'
import { TransactionalMemoryVaultRepository } from 'sos-sdk-node-ts/transactional-vault'
import { createVaultHostCataloguePublicationPolicyStore } from '../src/server/vault-host-catalogue-publication-policy'

test('keeps historical revisions while atomically sealing the policy and its new audit event', async () => {
  const scope = { hostDid: 'did:web:host.example.test', network: 'test-network', sector: 'research' }
  const id = createHash('sha256').update(JSON.stringify([scope.hostDid, scope.network, scope.sector])).digest('hex')
  const collection = 'hostCataloguePublicationPolicies'
  const changes = `${collection}/${id}/changes`
  const vault = new TransactionalMemoryVaultRepository()
  const sealer = createAesGcmProfileSealer(Buffer.alloc(32, 1))
  const previous = { allowTenantPublication: true, revision: 1 }
  await vault.put(collection, { id, ...scope, ...previous })
  await vault.put(changes, { id: '1', updated: previous })
  const store = createVaultHostCataloguePublicationPolicyStore(vault, sealer)
  expect(await store.read(scope)).toEqual(previous)
  const results = await Promise.all([
    store.change(scope, false, 1, 'controller-one'),
    store.change(scope, false, 1, 'controller-two'),
  ])
  expect(results.filter(Boolean)).toEqual([{ allowTenantPublication: false, revision: 2 }])
  const reopened = createVaultHostCataloguePublicationPolicyStore(vault, sealer)
  expect(await reopened.read(scope)).toEqual({ allowTenantPublication: false, revision: 2 })
  expect(await reopened.read({ ...scope, network: 'network' })).toEqual({ allowTenantPublication: false, revision: 0 })
  const row = await vault.get<{ id: string; sealed: string }>(collection, id)
  const event = await vault.get<{ id: string; sealed: string }>(changes, '2')
  expect(Object.keys(row!).sort()).toEqual(['id', 'sealed'])
  expect(Object.keys(event!).sort()).toEqual(['id', 'sealed'])
  const audit = JSON.parse(await sealer.unseal(event!.sealed,
    JSON.stringify(['controller-catalogue-publication-policy-v1', id, 2])))
  expect(audit).toEqual({
    previous, updated: { allowTenantPublication: false, revision: 2 },
    actorUid: 'controller-one', changedAt: expect.any(String),
  })
  await vault.put(changes, { id: '3', sealed: 'existing audit' })
  await expect(reopened.change(scope, true, 2, 'controller-two')).rejects.toThrow('audit revision')
  expect(await reopened.read(scope)).toEqual({ allowTenantPublication: false, revision: 2 })
  expect(await vault.get(changes, '3')).toEqual({ id: '3', sealed: 'existing audit' })
  expect(await vault.get(changes, '1')).toEqual({ id: '1', updated: previous })
  await vault.put(collection, { id, sealed: event!.sealed })
  await expect(reopened.read(scope)).rejects.toThrow()
})
