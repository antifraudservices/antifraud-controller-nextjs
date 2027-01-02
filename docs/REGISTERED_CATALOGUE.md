# Publish entries as an organization controller

Open the portal’s Test Network page and sign in with the phone number registered
for the organization. Under **Organization catalogue**, paste a JSON:API
document with a `data` array containing either products or services. Select
**Publish catalogue entries**. Use the same type and entry ID to update an
entry. The portal shows the latest public offerings after the gateway confirms
the update.

Select **Withdraw** next to an offering to remove it from public discovery.
The portal refreshes the tenant feed and opens the offering history. To find
it again after withdrawing it, choose its type and enter the same ID in
**Look up version history**. Each recorded version retains its listing details.

The host catalogue points to the tenant DCAT catalogue. Follow its
`dcat:service` entry to the public offerings feed to check what consumers
discover. This publication updates the catalogue. A service credential is
maintained through its separate issuance flow.

## Terminología en español

Usar **ofrecimiento de productos y servicios** para la publicación en el
espacio de datos. Para una credencial, usar **ofrecimiento de credencial**
o **ofrecer una credencial**, según la frase.

## Enable in a controlled deployment

Enable `CONTROLLER_CATALOGUE_ENABLED` on an organization-controller portal in
Test Network. Configure the Firebase web settings and set
`CONTROLLER_CATALOGUE_FIREBASE_PROJECT_ID` to the same project. Set
`CONTROLLER_CATALOGUE_GATEWAY_ORIGIN` and
`CONTROLLER_CATALOGUE_KMS_KEY` in the server deployment. Limit the portal
profile to the allowed jurisdictions and sectors.

The server reads the registered controller profile through the shared
Firestore Vault adapter. Authorized operators retain the existing profile
address in the server-only `registeredControllerCatalogueProfiles`
collection. The document ID and owner must match the Firebase account. Store
the registered profile ID, wallet derivation ID, operational controller and
provider DIDs, device client ID, tenant issuer, route context and registered
public keys. Seal the existing wallet seed with the configured KMS key and
authenticate the JSON array of owner ID, profile ID, provider DID, actor DID
and client ID as additional authenticated data. The portal never takes the
tenant route or signing material from a browser request. Use Firestore rules
that deny direct client access to this collection.

## Host publication policy storage

When `PONTUS_X_PUBLICATION_ENABLED=true`, configure the server-only
`CONTROLLER_CATALOGUE_POLICY_KMS_KEY` in the policy editor deployment. Use a
dedicated symmetric key and grant its encrypt and decrypt permissions to the
Controller workload identity. The editor requires the existing assigned host
controller session. The shared transactional Firestore Vault commits the
encrypted policy and its encrypted audit event together. Both envelopes are
bound to the existing host, network and sector address. An audit envelope is
also bound to its revision.

The first authorized update of a historical policy replaces the current
document at the same address and keeps the previous audit documents. Existing
policies remain readable before their first update. Historical audits retain
their original layout. Verify key and datastore access before enabling the
feature and keep the same key available to subsequent revisions of the
deployment. A binary from before the cutover cannot read policies written in
the new format. Keep the previous writer out of service after enabling the
encrypted writer.

## Run the browser journey

Against a provisioned test portal and gateway, run
`npx playwright test --config playwright.catalogue.config.ts`. Set
`CONTROLLER_CATALOGUE_E2E_PORTAL_ORIGIN` and
`CONTROLLER_CATALOGUE_E2E_PUBLIC_FIXTURE` to the portal origin and the fixture
file. The fixture has the gateway origin in `gateway`, two DCAT paths in
`hostCataloguePath` and `tenantCataloguePath`, and one valid product JSON:API
entry in `offering`. Use the existing private virtual-phone configuration for
`E2E_CONTROLLER_FIREBASE_PHONE_NUMBER` and
`E2E_CONTROLLER_FIREBASE_PHONE_CODE`. Set
`E2E_OTHER_FIREBASE_PHONE_NUMBER` and `E2E_OTHER_FIREBASE_PHONE_CODE` for a
different account with no tenant profile.
