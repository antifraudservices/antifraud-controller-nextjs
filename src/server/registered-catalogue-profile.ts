import type { TransactionalVaultRepository } from 'sos-sdk-node-ts/transactional-vault'

export type RegisteredCatalogueProfile = Readonly<{
  ownerId: string
  profileId: string
  walletKeyDerivationId: string
  actorDid: string
  providerDid: string
  clientId: string
  tenantIssuer: string
  routeContext: { tenantId: string; jurisdiction: string; sector: string }
  publicJwks: readonly Readonly<Record<string, unknown>>[]
  sealedWalletSeed: string
}>

type ProfileRow = RegisteredCatalogueProfile & { id: string }

/** The authenticated account owns the lookup. Preserve the existing wrapped rows. */
export async function readRegisteredCatalogueProfile(vault: Pick<TransactionalVaultRepository, 'get'>, ownerId: string) {
  const profile = await vault.get<ProfileRow>('registeredControllerCatalogueProfiles', ownerId)
  return profile?.ownerId === ownerId ? profile : undefined
}
