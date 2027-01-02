# Changelog

All notable changes to this project are documented here.

## Unreleased

- Read the registered catalogue controller profile through the shared
  Firestore Vault. Preserve the existing server-only profile address and
  KMS-wrapped seed, and require ownership by the authenticated account.

- Store the Controller catalogue publication policy and each new audit
  revision through the shared transactional Vault with separate server-side
  key custody. Preserve historical policy scope and audit entries at cutover.

- Document promotion of the locally verified container by digest without rebuilding.

- Validate the Controller on the latest Node.js 26.x LTS release and require
  at least 26.14.0.

- Define the common hosting administration profile and admission contract.
- Document the retained admission authority of a host with a single controller.

- Add local controller upload and digest-bound linking of an identity
  document to the selected active employee in the authorized directory.
- Resolve the active employee in the controller's gateway directory before
  submitting a qualification attestation, preserving the canonical subject
  reference and accepting existing bare employee identifiers.

- Let registered controllers withdraw catalogue offerings and inspect their
  version history. Read the public catalogue after withdrawal.

- Let phone-authenticated organization controllers publish and update products
  and services with their registered tenant identity. Read the public catalogue
  back from the gateway after each update.

- Replace the controller workspace request with independent resource routes,
  separate availability and targeted readback after writes. Add employee
  search by email and role.

- Expose the host registry to the verified Test Network operator and forward
  that operator’s token to the asynchronous gateway registry operations.

- Show server-configured unsupported sections before loading the controller
  workspace, without marking unresolved independent sections unavailable.

- Document the resource-specific controller BFF contract and report an
  unavailable workspace separately from unsupported resource capabilities.

- Show controller availability per gateway feature. Unsupported groups,
  departments, evidence, or Clearing House operations leave other features
  accessible. Keep existing assignments when editing just one membership type.

- Allow assigned host controllers to enable tenant-owned external catalogue
  publication per sector, with a revisioned policy and audit history.

- Add an App Hosting profile for the Test Network controller, with separate
  Firebase settings, host assignments and Gateway credentials.

- Limit automatic approval to enabled technical sectors in Test Network.
  Earlier automatic decisions outside this scope return to review when retried.

- Show the original policy conditions and effective country coverage on
  newly recorded decisions, including after the host changes the policy.

- Let authorized host reviewers inspect approved and rejected cases with
  their evidence references, decision source and policy revision.

- Show the application reference in the review queue while ICA evidence is
  pending, and reject an attempt to associate another case with the binding.

- Require matching ICA evidence to reuse a prior organization admission
  approval, preserving its audit history when verification is unavailable.

- Add a Test Network review queue for explicitly delegated host reviewers.
  Manual decisions use the current decision revision and append a reviewer
  audit event. Approval requires verified ICA organization evidence.

- Add a Test Network decision lookup for the assigned Gateway service.
  Missing or out-of-scope decision records require review.
- Evaluate new admissions against the current host policy and record the
  result, policy revision and ICA evidence references atomically. Preserve
  committed approvals when a registration is retried.

- Add Test Network host admission settings with Firebase phone sign-in,
  scoped controller assignments, country selection, evidence conditions and
  versioned Firestore audit history.
- Update Next.js to 16.4.5 for the upstream security fixes.

- Document the proposed organization-subject and department-index model,
  including provider inheritance, configurable creation fields, separation of
  administrative and confidential-data authority, and provenance-preserving
  reassignment. Mark implementation and patent coverage as unverified; no
  runtime or deployment changes are included.

- Define the application explicitly as the sector-neutral controller portal
  for both host administration and tenant administration across the complete
  data space. Branded personal and professional portals remain consumers or
  links, never owners of controller authority.
- Update the shared hosting screens to `antifraud-hosting-components-react`
  1.0.2.

- Add sector-neutral `Places management` and `Public Services management`
  group templates. Public Services management includes the separately reviewed
  catalog-publication capability for the Schema.org Place and Service graph
  distributed through DCAT. Keep the Controller at Group creation, assignment
  and reusable authorization; operational catalog management belongs to
  shared components consumed by authorized personal/professional portals.

- Remove operational Place and Client service screens and action routes from
  the Controller portal so catalog management cannot drift into its authority
  boundary.

- Resolve synthetic professional test roles from the trusted hostname sector
  profile and reject invitation roles outside that server-owned catalog.
- Replace browser-authored group capability arrays with reviewed backend group
  templates, including the canonical synthetic Test Network workflow groups.

- Restore the shared Demo, Test Network and Production entry screen before
  authentication, and move host directory/workforce rendering to the dedicated
  hosting component package without changing the controller BFF authority.

- Resolve the hosted Beta Controller page at request time so its server-owned Demo authorization and environment controls use App Hosting runtime configuration instead of a static build-time snapshot.

- Connect the qualification editor through its authenticated BFF to the neutral
  Terminology SDK and accessible selector. The employer intent now retains the
  selected canonical system, version, optional concept URI and code across
  English/Spanish label changes before issuer verification.

- Upload evidence bytes through the high-level Node SDK, verify the Gateway
  receipt and exact authorized retrieval, and keep only the governed CID in
  qualification evidence. The business model remains Schema.org and DIDComm
  transports the binary; no FHIR `DocumentReference` is introduced.
- Consume exact published SDK artifacts only after cumulative local and real
  local-network gates pass; repository documentation does not pin a transient
  release candidate version.

- Define Demo as the only executable MVP environment, with Test Network gated
  on separately deployed Fabric and service endpoints, Production disabled and server-owned
  collection-prefix isolation.
- Publish the controller delivery gates as repository-owned GitHub issues and
  link the parity backlog to their executable acceptance work.
- Permit the synthetic controller authority only in local development or an
  explicitly declared staging demo, while Test Network and production remain
  fail-closed.
- Document that interactive local portal acceptance targets real
  `local-network` Fabric and that staging demo persistence uses the same gateway
  contract with a six-second simulated ledger delay.
- Replace browser-only workforce fixtures with authenticated gateway state for
  organization, licences, employees, invitations, devices, groups,
  departments, memberships, reusable authorizations and notifications.
- Reload authoritative workspace state after every mutation and prove that it
  survives a browser reload during the local gateway process.
- Add optional initial group and department selections to invitations.
- Add the addressed Clearing House inbox and confirmation or rejection action
  without exposing confidential evidence or browser-owned authority.
- Add the neutral controller evidence workspace for employee identity,
  age-over predicates and employer-reviewed qualification evidence.
- Add desktop and mobile Playwright coverage for the employee age-over editor
  and employer qualification flow through the real local BFF, Node SDK and
  in-memory gateway, with returned transaction identifiers.
- Hash PDF, PNG, JPEG and TIFF fixtures in the local BFF as CIDv1 raw with
  SHA3-384 instead of relying on unsupported browser Web Crypto algorithms.
- Assert that browser evidence intents contain no actor, assignment, group
  authorization, channel, zone or smart-contract authority.
- Consume the published portal-components artifact and synchronize the
  lockfile with its verified registry integrity at cumulative release time.
- Align controller theme variables and responsive workforce selectors with the
  public component package's neutral `afpc-*` namespace.
- Keep the browser journey focused on accessible lifecycle behavior instead of
  private component CSS class names.
- Establish the public Antifraud-owned controller application.
- Consume the controlled Antifraud workforce component migrated from the
  compatible public Apache-2.0 component package with provenance retained.
- Add the neutral identity-evidence group and exact create, update, evidence,
  verification, subject-attestation and relationship-attestation capabilities.
- Specify active assignment plus active group membership and reusable group
  authorization, with separate optional subject authorization and no
  employee-specific Consent.
- Define invitation and assignment-change Communication notices and the
  executable completion journey required before the integration is claimed.
- Define controller and authorized human-resources employee evidence for staff
  identity and qualifications, including authoritative organization lookup and
  separate employer and source-issuer proofs.
- Replace the placeholder permissions and scheduling destinations with a
  controller-owned groups and departments workspace.
- Add employee filtering and collapsible group and department memberships.
- Add group-centric member lists and creation of neutral employee groups and
  organization departments.

## 0.1.0 - Unreleased

- Migrate and neutralize the controller shell as the initial local baseline.
