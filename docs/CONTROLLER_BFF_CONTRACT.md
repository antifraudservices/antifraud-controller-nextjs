# Controller BFF contract

Bind each operation to the signed-in controller's registered profile. The
BFF resolves the tenant, jurisdiction, sector, provider DID and registered
device from that profile. Use the existing SDK transport to submit the signed
DIDComm request and poll its matching result. Confirm the result and project
only the fields needed by the screen.

## Existing resource operations

| Interaction | Existing BFF or SDK contract | Operations and readback |
| --- | --- | --- |
| Organization identity and status | `POST /api/organizations/resolve` and `POST /api/organizations/lifecycle` | Resolve the public DID for navigation. Read private organization status with the enrolled tenant controller. Verify disable, enable and purge for the exact organization in the host registry. |
| Controller profile and wallet | `POST /api/profiles/activation` and registered profile unlock | Exchange the activation credential through `Token/_exchange` and register the client through `Device/_dcr`. Verify the controller, tenant, device and signing identity when reopening the profile. |
| Employee directory | `POST /api/employees/lifecycle` with the `list` action | Submit tenant `Employee/_search` and poll `_search-response`. Preserve independent searches by email or occupation and the unfiltered list for that tenant. |
| Employee invitation and activation | `POST /api/employees/invitations` and `POST /api/employees/activation` | Create the invitation using an available seat through `Employee/_batch` and `License/_issue` as applicable. The recipient completes exchange and DCR. Confirm the employee and the seat assignment. |
| Employee lifecycle and recovery | `POST /api/employees/lifecycle` and `POST /api/profiles/employee-recovery` | Disable, reactivate or purge the selected employee. Purge requires inactive state. Confirm the resulting status and seat state. Recovery verifies a fresh OTP and updates the employee's wallet and session binding. |
| Licences | `POST /api/licenses` and the SDK licence search | Read seats and assignments using `License/_search`. Keep the request for additional seats, the confirmed order and authoritative seat readback as separate operations. |
| Devices | Device actions in `POST /api/employees/lifecycle` | Load the relevant seat and device assignments. Revoke one exact registered device through `Device/_revoke` and check the device and seat readback. |
| Departments | Department management and organization directory | Load and update the selected department. Keep its employee assignments independently addressable. |
| Groups and memberships | Group management and membership operations for the registered controller | Submit `organization/org.hl7.fhir.r5/Group/_search` and poll the response where the gateway advertises that operation. For writes, resolve approved group templates on the server. Confirm the selected group and any affected membership. |
| Notifications | Gateway-owned invitation, acceptance and lifecycle notifications | Read the authorized inbox on demand and verify that actionable references still resolve to the correct resource. |
| Identity and qualifications | Existing identity and qualification evidence actions | Preserve identity, age-over and employer evidence, including authorized attachment readback, within the exact organization boundary. An employer attestation retains its distinct authority. |
| Clearing House | Existing addressed-reference and decision actions | Read only references addressed to the authorized organization. Confirm decisions through their own receipt and readback. |
| Host operator administration | Separate host-controller BFF | Verify host eligibility for registry and admission operations. Keep the host directory and admission policies separate from tenant workforce privileges. |

Organization data loads independently. Open each view to perform its own
queries with the filters supported by its resource. A membership edit
refreshes only the affected resources and preserves unrelated assignments.
A catalogue publication permission is a capability assignment for the
authorized publisher. The publishing portal owns the catalogue workflow.

## Target contract for hosting authority

The same controller application manages hosting policy and organization
admission for any compatible gateway. Keep the business actions and
authorization checks consistent across provider adapters.

| Profile | Authority |
| --- | --- |
| Technical host operator | Technical operations authorized for the selected host. |
| Hosting administration controller | Admission policy, organization decisions, hosting lifecycle and delegation on behalf of the administering organization. |
| Delegated admission reviewer | The specific operations granted for the selected host, environment, jurisdiction and sector. |

A separate hosting administrator is optional. When the host has no separate
designation, its registered controller retains the existing authority for
organization admission. An infrastructure provider can operate multiple
hosts without enrolling its workforce as tenants on every host.

When a separate organization is designated, the host binds that organization's
registered tenant and controller profile to its admission role. Employee
delegation requires verified membership and a host-scoped grant. An invalid
or revoked designation requires review and does not activate the default
authority.

A sign-in account can be associated with both controller profiles. This
supports existing deployments that use one contact email for the two
responsibilities. Opening a profile selects its registered identity and
grants. The backend checks the selected profile, its trusted binding and the
specific operation on every request. Switching profiles selects a new
authorization context. A contact email supplies identity-matching information
only.

The hosting administration controller can manage delegated reviewers for
the permitted scope. Admission evaluates versioned policy and verified
evidence for the exact application. A completed policy decision and the
gateway's materialized organization status are separate readbacks.
Suspend and reactivate the hosting relationship through the supported
lifecycle actions. Editing the administering organization's own record
uses its organization-controller profile. Irreversible purging requires
its separate lifecycle authority.

Acceptance includes the original single controller, a separately designated
administrator, one account with two profiles, and two accounts with separate
profiles. Exercise rejection when a configured designation is invalid or
revoked. Exercise policy editing, review, admission and
lifecycle against each supported gateway. Verify denied requests with the
wrong profile, revoked membership, a different host or sector, and the
administering organization's protected record. Preserve existing users'
verified authority when migrating legacy profiles.

## Permissions and acceptance

Resolve authority from the registered session and evaluate it independently
for the requested resource and action. Where an endpoint accepts a SMART
access token, request only the scope needed and reuse a valid token only
within its granted scope and audience. For routes that use the registered
controller DIDComm contract, preserve that transport and the gateway's
resource-level authorization. A workspace summary conveys no authority
to search employees, read licences or devices, or manage groups.

Exercise every row for the capabilities the connected gateway supports.
Include the entire employee, licence, and device lifecycle with exact
readback. Verify that an unavailable group operation leaves employee and
licence reads usable, and that another tenant's identifiers cannot select
its staff, memberships, or devices.

## Controller portal routes

The controller Demo reads `GET /api/controller/organization`,
`/employees`, `/licences`, `/devices`, `/invitations`, `/departments`,
`/groups` and `/notifications` as separate requests. Employee search accepts
`email` and `role` independently or together. After a successful write, the
portal reloads the affected resources. A missing resource route disables
its capability without disabling other sections. A denied or temporarily
unavailable resource shows a separate status.

The Demo adapter uses the gateway's individual controller resource endpoints.
The registered tenant adapter for gateways using the asynchronous DIDComm
operations needs the same controller enrollment, wallet unlock and device
binding described above. Host registry searches use separate host authority.
On a hosted environment the BFF verifies that the controller session
matches the configured host operator before forwarding it to the host.
