'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { OrganizationWorkforceAdministration, type OrganizationWorkforceCopy, type WorkforceEmployee, type WorkforceInvitation } from 'antifraud-hosting-components-react'
import { EmployeeMembershipDirectory, OrganizationStructureAdministration, type EmployeeOrganizationMembership, type OperationalGroup, type OperationalGroupTemplate, type OrganizationDepartment } from './OrganizationStructureAdministration'
import { EvidenceAdministration } from './EvidenceAdministration'
import { ClearingHouseAdministration } from './ClearingHouseAdministration'
import { controllerFeatureMessage, type ControllerFeature, type ControllerFeatureStatus, type ControllerFeatureStatuses } from '../config/controller-features'
import { CONTROLLER_RESOURCES, readControllerResources, type ControllerResource, type ControllerResourceResults } from '../config/controller-resources'
import type { ControllerAction } from '../server/controller-administration'
import type { PortalModule } from '../config/portal-config'
import type { EmployeeRoleOption } from '../server/professional-role-policy'
import type { OrganizationGroupTemplateOption } from '../server/organization-group-policy'

type WorkspaceView = 'home' | 'organization' | 'members' | 'departments' | 'groups' | 'evidence' | 'clearing-house'

const WORKFORCE_COPY: OrganizationWorkforceCopy = Object.freeze({
  title: 'Members and devices', description: 'Manage licences, invitations, members and their registered devices.', totalLicenses: 'Licences', usedLicenses: 'Assigned', freeLicenses: 'Free', employeesTitle: 'Members and registered devices', invitationsTitle: 'Pending and completed invitations', inviteTitle: 'Invite a member', emailLabel: 'Email', roleLabel: 'Administrative role', unlockSecretLabel: 'Controller PIN', invite: 'Create invitation', inviting: 'Creating…', noFreeLicenses: 'No free licences are available.', noEmployees: 'No members are registered.', noInvitations: 'No invitations have been issued.', licenseColumn: 'Licence', employeeColumn: 'Member', roleColumn: 'Assignment', statusColumn: 'Status', devicesColumn: 'Devices', actionsColumn: 'Actions', active: 'Active', inactive: 'Inactive', pending: 'Pending', accepted: 'Accepted', cancelled: 'Cancelled', disable: 'Suspend member', reactivate: 'Reactivate member', purge: 'Purge and release licence', confirmDisable: 'Suspend this member? Their licence and identity will be retained.', confirmReactivate: 'Reactivate this member?', confirmPurge: 'Purge this member permanently and release their licence?', devicesLater: 'Not reported',
})

const workspaceCards: readonly Readonly<{ view: WorkspaceView; module: PortalModule; features: readonly ControllerFeature[]; title: string; description: string }>[] = Object.freeze([
  { view: 'organization', module: 'organization', features: ['organization'], title: 'Organization information', description: 'Review the authenticated organization and its authoritative administration state.' },
  { view: 'members', module: 'workforce', features: ['workforce'], title: 'Members and devices', description: 'Manage licences, invitations, members and registered devices.' },
  { view: 'departments', module: 'structure', features: ['departments'], title: 'Departments', description: 'Maintain the organization structure used by employees and authorization groups.' },
  { view: 'groups', module: 'structure', features: ['groups'], title: 'Employee groups', description: 'Assign reusable, narrowly scoped operational capabilities.' },
  { view: 'evidence', module: 'evidence', features: ['identity-evidence', 'qualification-evidence'], title: 'Identity and qualification evidence', description: 'Record employee identity checks, age-over predicates and qualification evidence.' },
  { view: 'clearing-house', module: 'clearing-house', features: ['clearing-house'], title: 'Clearing House', description: 'Review evidence references addressed to this organization and record a decision.' },
])

const NO_DISABLED_FEATURES: readonly ControllerFeature[] = []
const RESOURCE_NAMES = Object.keys(CONTROLLER_RESOURCES) as ControllerResource[]
const ACTION_READBACK = {
  'create-department': ['departments'],
  'create-group': ['groups'],
  'create-invitation': ['invitations', 'licences', 'notifications'],
  'accept-invitation': ['employees', 'invitations', 'licences', 'devices', 'notifications'],
  'set-status': ['employees', 'notifications'],
  'set-memberships': ['employees', 'notifications'],
  'purge-employee': ['employees', 'devices', 'licences', 'notifications'],
} as const satisfies Record<ControllerAction['type'], readonly ControllerResource[]>

async function submitAction(action: ControllerAction): Promise<void> {
  const response = await fetch('/api/controller/actions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(action) })
  if (!response.ok) {
    const payload = await response.json() as { error?: string }
    throw new Error(payload.error ?? 'Controller action failed.')
  }
}

function InformationalPanel({ title, children }: Readonly<{ title: string; children: React.ReactNode }>) {
  return <section className="reused-panel"><h2>{title}</h2>{children}</section>
}

function InvitationAssignments({ groups, departments, groupReferences, departmentReferences, onGroupsChange, onDepartmentsChange, groupsAvailable, departmentsAvailable }: Readonly<{
  groups: readonly OperationalGroup[]; departments: readonly OrganizationDepartment[]; groupReferences: readonly string[]; departmentReferences: readonly string[]
  groupsAvailable: boolean; departmentsAvailable: boolean
  onGroupsChange(value: readonly string[]): void; onDepartmentsChange(value: readonly string[]): void
}>) {
  return <section className="membership-directory" aria-labelledby="invitation-assignments-title"><header><div><h2 id="invitation-assignments-title">Initial invitation assignments</h2><p>Optionally choose the groups and departments proposed in the next invitation.</p></div></header><div className="membership-options">{groupsAvailable ? <fieldset><legend>Groups</legend>{groups.map(group => <label key={group.id}><input type="checkbox" checked={groupReferences.includes(group.id)} onChange={event => onGroupsChange(changeSet(groupReferences, group.id, event.currentTarget.checked))}/><span>{group.name}</span></label>)}</fieldset> : null}{departmentsAvailable ? <fieldset><legend>Departments</legend>{departments.map(department => <label key={department.id}><input type="checkbox" checked={departmentReferences.includes(department.id)} onChange={event => onDepartmentsChange(changeSet(departmentReferences, department.id, event.currentTarget.checked))}/><span>{department.name}</span></label>)}</fieldset> : null}</div></section>
}

export function ControllerWorkspace({ portalName, organizationName, modules, employeeRoles, groupTemplates, disabledFeatures = NO_DISABLED_FEATURES, allowIdentityDocument = false }: Readonly<{
  portalName: string
  organizationName: string
  modules?: readonly PortalModule[]
  employeeRoles?: readonly EmployeeRoleOption[]
  groupTemplates?: readonly OrganizationGroupTemplateOption[]
  allowIdentityDocument?: boolean
  disabledFeatures?: readonly ControllerFeature[]
}>) {
  const [view, setView] = useState<WorkspaceView>('home')
  const [result, setResult] = useState<ControllerResourceResults>({ data: {}, status: {} })
  const directory = result.data
  const [employeeFilters, setEmployeeFilters] = useState({ email: '', role: '' })
  function resourceStatus(...resources: ControllerResource[]): ControllerFeatureStatus | undefined {
    const statuses = resources.map(resource => result.status[resource])
    return statuses.find(status => status === 'forbidden')
      ?? statuses.find(status => status === 'unavailable')
      ?? statuses.find(status => status === 'unsupported')
      ?? (statuses.every(status => status === 'available') ? 'available' : undefined)
  }
  const features: Partial<ControllerFeatureStatuses> = {
    organization: resourceStatus('organization'),
    workforce: resourceStatus('employees', 'licences', 'invitations'),
    departments: resourceStatus('departments'),
    groups: resourceStatus('groups'),
    'identity-evidence': resourceStatus('employees'),
    'qualification-evidence': resourceStatus('employees'),
    'clearing-house': 'available',
    ...Object.fromEntries(disabledFeatures.map(feature => [feature, 'unsupported'])),
  }
  const [clearingHouseStatus, setClearingHouseStatus] = useState<ControllerFeatureStatus>()
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('')
  const [unlockSecret, setUnlockSecret] = useState('')
  const [inviteGroupReferences, setInviteGroupReferences] = useState<readonly string[]>([])
  const [inviteDepartmentReferences, setInviteDepartmentReferences] = useState<readonly string[]>([])

  const refresh = useCallback(async (resources: readonly ControllerResource[], filters?: typeof employeeFilters) => {
    return Promise.all(resources.map(async resource => {
      const next = await readControllerResources([resource], disabledFeatures, fetch, filters)
      setResult(current => {
        const data = { ...current.data }
        delete data[resource]
        return { data: { ...data, ...next.data }, status: { ...current.status, ...next.status } }
      })
      return next.status[resource]
    }))
  }, [disabledFeatures])
  const load = useCallback(() => { void refresh(RESOURCE_NAMES, employeeFilters) }, [employeeFilters, refresh])
  useEffect(() => { void refresh(RESOURCE_NAMES) }, [refresh])

  const mutate = useCallback(async (action: ControllerAction) => {
    setBusy(true)
    setError(undefined)
    try {
      await submitAction(action)
      const refreshed = await refresh(ACTION_READBACK[action.type], employeeFilters)
      if (refreshed.some(status => status !== 'available' && status !== 'unsupported')) {
        setError('The action was accepted. Some changes could not be checked. Reload before trying again.')
      }
      return true
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Controller action failed.')
      return false
    } finally {
      setBusy(false)
    }
  }, [employeeFilters, refresh])

  const employees = useMemo<readonly WorkforceEmployee[]>(() => {
    const deviceCounts = new Map(directory.devices?.map(item => [item.employeeReference, item.deviceReferences.length]))
    return (directory.employees ?? []).map(employee => ({ id: employee.reference, licenseId: employee.licenceReference, email: employee.email, role: employee.role, status: employee.status, deviceCount: deviceCounts.get(employee.reference) }))
  }, [directory.employees, directory.devices])
  const invitations = useMemo<readonly WorkforceInvitation[]>(() => (directory.invitations ?? []).map(invitation => ({ id: invitation.reference, email: invitation.email, role: invitation.role, status: invitation.status as WorkforceInvitation['status'] })), [directory])
  const groupsAvailable = features?.groups === 'available'
  const departmentsAvailable = features?.departments === 'available'
  const groups = useMemo<readonly OperationalGroup[]>(() => (groupsAvailable ? directory.groups ?? [] : []).map(group => ({ id: group.reference, name: group.name, template: templateFor(group.capabilities), capabilities: group.capabilities, authorizationReference: group.authorizationReference })), [directory, groupsAvailable])
  const departments = useMemo<readonly OrganizationDepartment[]>(() => (departmentsAvailable ? directory.departments ?? [] : []).map(department => ({ id: department.reference, name: department.name })), [directory, departmentsAvailable])
  const memberships = useMemo<readonly EmployeeOrganizationMembership[]>(() => (directory.employees ?? []).map(employee => ({ employeeId: employee.reference, groupIds: employee.groupReferences ?? [], departmentIds: employee.departmentReferences ?? [] })), [directory])

  function open(next: WorkspaceView): void { setView(next); window.scrollTo({ top: 0 }) }
  function invite(): void { void mutate({ type: 'create-invitation', email: email.trim(), role, groupReferences: groupsAvailable ? inviteGroupReferences : [], departmentReferences: departmentsAvailable ? inviteDepartmentReferences : [] }).then(ok => { if (!ok) return; setEmail(''); setRole(''); setUnlockSecret(''); setInviteGroupReferences([]); setInviteDepartmentReferences([]) }) }
  function searchEmployees(form: HTMLFormElement): void {
    const values = new FormData(form)
    const filters = { email: String(values.get('email') ?? '').trim(), role: String(values.get('role') ?? '').trim() }
    setEmployeeFilters(filters)
    void refresh(['employees'], filters)
  }
  function changeMembership(employeeId: string, kind: 'group' | 'department', membershipId: string, enabled: boolean): void {
    if (features?.[kind === 'group' ? 'groups' : 'departments'] !== 'available') return
    const current = memberships.find(item => item.employeeId === employeeId) ?? { employeeId, groupIds: [], departmentIds: [] }
    void mutate({ type: 'set-memberships', employeeReference: employeeId, membershipKind: kind, groupReferences: kind === 'group' ? changeSet(current.groupIds, membershipId, enabled) : current.groupIds, departmentReferences: kind === 'department' ? changeSet(current.departmentIds, membershipId, enabled) : current.departmentIds })
  }
  function createGroup(name: string, template: OperationalGroupTemplate): void { void mutate({ type: 'create-group', name, template }) }
  function createDepartment(name: string): void { void mutate({ type: 'create-department', name }) }

  const displayedOrganization = (features?.organization === 'available' && directory.organization?.displayName) || organizationName
  const enabledModules = modules ?? workspaceCards.map(item => item.module)
  const enabledCards = workspaceCards.filter(card => enabledModules.includes(card.module))
  function sectionStatus(section: readonly ControllerFeature[]): ControllerFeatureStatus | undefined {
    const statuses = section.map(feature => feature === 'clearing-house' && features[feature] === 'available'
      ? clearingHouseStatus ?? 'available'
      : features[feature])
    if (statuses.includes('available')) return 'available'
    if (statuses.includes('unavailable')) return 'unavailable'
    if (statuses.includes('forbidden')) return 'forbidden'
    return statuses.includes(undefined) ? undefined : 'unsupported'
  }
  function sectionUnavailable(section: readonly ControllerFeature[]): boolean {
    const status = sectionStatus(section)
    return status !== undefined && status !== 'available'
  }
  const currentCard = enabledCards.find(card => card.view === view)
  const currentStatus = view === 'clearing-house' ? features?.['clearing-house'] : currentCard && sectionStatus(currentCard.features)
  const roleOptions = employeeRoles ?? [{ value: 'organization-manager', label: 'Organization manager' }, { value: 'evidence-reviewer', label: 'Evidence reviewer' }, { value: 'audit-viewer', label: 'Audit viewer' }]
  return <div className="controller-workspace" data-reuse-source="antifraud-hosting-components-react@1">
    <header className="controller-header"><button type="button" className="controller-brand" onClick={() => open('home')} aria-label={`${portalName} home`}><span className="controller-mark" aria-hidden="true">◇</span><span><strong>{portalName}</strong><small>Organization controller</small></span></button><div className="controller-context"><small>Active organization</small><strong>{displayedOrganization}</strong></div><button type="button" className="controller-account">Controller session</button></header>
    <nav className="controller-nav" aria-label="Controller administration"><button type="button" aria-current={view === 'home' ? 'page' : undefined} onClick={() => open('home')}>Home</button>{enabledCards.map(card => <button type="button" key={card.view} aria-current={view === card.view ? 'page' : undefined} data-unavailable={sectionUnavailable(card.features) || undefined} onClick={() => open(card.view)}>{card.title}</button>)}</nav>
    <main className="controller-main">
      <div className="controller-demo-note" role="status"><strong>Authenticated controller</strong><span>{busy ? 'Saving authoritative state…' : 'Organization authority is resolved by the backend and every mutation is reloaded from the gateway.'}</span></div>
      {error ? <p role="alert">{error}</p> : null}
      {view === 'home' ? <><section className="controller-welcome"><span>Organization controller</span><h1>{displayedOrganization}</h1><p>Choose an administrative section.</p></section><section className="controller-card-grid" aria-label="Controller capabilities">{enabledCards.map(card => <button type="button" className="controller-card" key={card.view} data-unavailable={sectionUnavailable(card.features) || undefined} onClick={() => open(card.view)}><span aria-hidden="true">→</span><strong>{card.title}</strong><small>{sectionUnavailable(card.features) ? controllerFeatureMessage(sectionStatus(card.features)) : card.description}</small></button>)}</section></> : <>
        <button type="button" className="workspace-back" onClick={() => open('home')}>← Back to controller home</button>
        {currentCard && currentStatus !== 'available' ? <InformationalPanel title={currentCard.title}>
          <p role="status">{controllerFeatureMessage(currentStatus)}</p>
          {currentStatus === 'unavailable' ? <button type="button" onClick={load}>Try again</button> : null}
        </InformationalPanel> : <>
        {view === 'members' ? <div className="shared-workforce-wrapper"><form onSubmit={event => { event.preventDefault(); searchEmployees(event.currentTarget) }}><label>Member email <input name="email" type="email" /></label><label>Member role <input name="role" /></label><button type="submit">Search members</button></form>{resourceStatus('devices') !== 'available' ? <p role="status">Devices · {controllerFeatureMessage(resourceStatus('devices'))}</p> : null}<section className="current-controller-summary" aria-label="Current controller"><span><strong>Authenticated controller</strong><small>Protected controller reservation</small></span><span>Managed by trusted backend state</span></section>{features?.groups === 'unsupported' ? <p role="status">Group assignments are unavailable on this gateway.</p> : null}{features?.departments === 'unsupported' ? <p role="status">Department assignments are unavailable on this gateway.</p> : null}{groupsAvailable || departmentsAvailable ? <InvitationAssignments groupsAvailable={groupsAvailable} departmentsAvailable={departmentsAvailable} groups={groups} departments={departments} groupReferences={inviteGroupReferences} departmentReferences={inviteDepartmentReferences} onGroupsChange={setInviteGroupReferences} onDepartmentsChange={setInviteDepartmentReferences}/> : null}<OrganizationWorkforceAdministration copy={WORKFORCE_COPY} summary={directory.licences ? { total: directory.licences.total, used: directory.licences.assigned, free: directory.licences.free } : { total: 0, used: 0, free: 0 }} employees={employees} invitations={invitations} roles={roleOptions} email={email} role={role} unlockSecret={unlockSecret} onEmailChange={setEmail} onRoleChange={setRole} onUnlockSecretChange={setUnlockSecret} onInvite={invite} onDisable={id => { void mutate({ type: 'set-status', employeeReference: id, status: 'inactive' }) }} onReactivate={id => { void mutate({ type: 'set-status', employeeReference: id, status: 'active' }) }} onPurge={id => { void mutate({ type: 'purge-employee', employeeReference: id }) }} />{groupsAvailable || departmentsAvailable ? <EmployeeMembershipDirectory groupsAvailable={groupsAvailable} departmentsAvailable={departmentsAvailable} employees={employees} groups={groups} departments={departments} memberships={memberships} onMembershipChange={changeMembership} /> : null}</div> : null}
        {view === 'organization' ? <InformationalPanel title="Organization information"><p>This state is read from the authenticated gateway organization.</p><dl className="controller-facts"><div><dt>Organization</dt><dd>{displayedOrganization}</dd></div><div><dt>Reference</dt><dd>{directory.organization?.reference ?? 'Loading…'}</dd></div><div><dt>Employees</dt><dd>{employees.length}</dd></div><div><dt>Notifications</dt><dd>{directory.notifications?.length ?? 0}</dd></div></dl></InformationalPanel> : null}
        {view === 'departments' ? <OrganizationStructureAdministration mode="departments" employees={employees} groups={groups} departments={departments} memberships={memberships} groupTemplates={groupTemplates} onCreateGroup={createGroup} onCreateDepartment={createDepartment} onMembershipChange={changeMembership} /> : null}
        {view === 'groups' ? <OrganizationStructureAdministration mode="groups" employees={employees} groups={groups} departments={departments} memberships={memberships} groupTemplates={groupTemplates} onCreateGroup={createGroup} onCreateDepartment={createDepartment} onMembershipChange={changeMembership} /> : null}
        {view === 'evidence' ? <EvidenceAdministration allowIdentityDocument={allowIdentityDocument} employees={directory.employees ?? []} identityStatus={features?.['identity-evidence']} qualificationStatus={features?.['qualification-evidence']} /> : null}
        {view === 'clearing-house' ? <ClearingHouseAdministration onAvailabilityChange={setClearingHouseStatus} /> : null}
        </>}
      </>}
    </main>
  </div>
}

function templateFor(capabilities: readonly string[]): OperationalGroupTemplate {
  if (capabilities.includes('identity.evidence.record')) return 'identity-evidence-administration'
  if (capabilities.includes('qualification-evidence:create')) return 'qualification-evidence-administration'
  if (capabilities.includes('qualification-inbox:list')) return 'clearing-house-review'
  if (capabilities.includes('controller.catalog.publish')) return 'public-services-management'
  if (capabilities.includes('controller.structure.write')) return 'places-management'
  if (capabilities.some(capability => capability.startsWith('organization/Subject.c?organization=Organization/'))) return 'subject-registration'
  if (capabilities.includes('organization/Schedule.cruds')) return 'scheduling-operations'
  if (capabilities.includes('organization/Encounter.cruds')) return 'encounter-operations'
  if (capabilities.includes('Subject/Composition.cuds')) return 'clinical-contribution'
  if (capabilities.includes('organization/CommunicationRequest.c')) return 'public-communication-request-publishing'
  return 'custom'
}

function changeSet(values: readonly string[], value: string, enabled: boolean): readonly string[] {
  return enabled ? [...new Set([...values, value])] : values.filter(item => item !== value)
}
