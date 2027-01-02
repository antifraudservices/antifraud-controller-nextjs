import { createHash } from 'node:crypto'
import type { ServerProfileSealer } from 'sos-sdk-node-ts/profile-sealer'
import type { TransactionalVaultRepository } from 'sos-sdk-node-ts/transactional-vault'
import type { HostAdmissionScope } from '../security/host-admission-authority'
import { INITIAL_CATALOGUE_PUBLICATION_POLICY, type CataloguePublicationPolicy } from './host-catalogue-publication-policy'

const collection = 'hostCataloguePublicationPolicies'
type PolicyRow = { id: string; sealed?: unknown } & Partial<HostAdmissionScope & CataloguePublicationPolicy>

function scopeId(scope: HostAdmissionScope) {
  return createHash('sha256').update(JSON.stringify([scope.hostDid, scope.network, scope.sector])).digest('hex')
}

function binding(id: string, revision?: number) {
  return JSON.stringify(['controller-catalogue-publication-policy-v1', id, revision ?? 'current'])
}

export function createVaultHostCataloguePublicationPolicyStore(vault: TransactionalVaultRepository, sealer: ServerProfileSealer) {
  async function readPolicy(row: PolicyRow | undefined, scope: HostAdmissionScope, id: string): Promise<CataloguePublicationPolicy> {
    if (!row) return INITIAL_CATALOGUE_PUBLICATION_POLICY
    let record: Partial<CataloguePublicationPolicy>
    if ('sealed' in row) {
      if (typeof row.sealed !== 'string' || !row.sealed) throw new Error('Invalid catalogue policy envelope.')
      record = JSON.parse(await sealer.unseal(row.sealed, binding(id)))
    } else {
      // The first successful change replaces a historical policy in place.
      if (row.hostDid !== scope.hostDid || row.network !== scope.network || row.sector !== scope.sector) {
        throw new Error('Invalid historical catalogue policy scope.')
      }
      record = row
    }
    const { allowTenantPublication, revision } = record
    if (typeof allowTenantPublication !== 'boolean' || typeof revision !== 'number'
      || !Number.isSafeInteger(revision) || revision < 1) {
      throw new Error('Stored catalogue publication policy is invalid.')
    }
    return { allowTenantPublication, revision }
  }

  return {
    async read(scope: HostAdmissionScope) {
      const id = scopeId(scope)
      return readPolicy(await vault.get<PolicyRow>(collection, id), scope, id)
    },
    async change(scope: HostAdmissionScope, allowTenantPublication: boolean, revision: number, actorUid: string) {
      const id = scopeId(scope)
      const changes = `${collection}/${id}/changes`
      return vault.runTransaction(async transaction => {
        const previous = await readPolicy(await transaction.get<PolicyRow>(collection, id), scope, id)
        if (previous.revision !== revision) return undefined
        const updated = { allowTenantPublication, revision: revision + 1 }
        const eventId = String(updated.revision)
        if (!Number.isSafeInteger(updated.revision) || await transaction.get(changes, eventId)) {
          throw new Error('Catalogue policy audit revision is invalid or already exists.')
        }
        const policy = await sealer.seal(JSON.stringify(updated), binding(id))
        const audit = await sealer.seal(JSON.stringify({
          previous, updated, actorUid, changedAt: new Date().toISOString(),
        }), binding(id, updated.revision))
        await transaction.put(collection, { id, sealed: policy })
        await transaction.put(changes, { id: eventId, sealed: audit })
        return updated
      })
    },
  }
}
