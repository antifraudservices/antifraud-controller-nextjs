import { controllerRouteAccess } from '../../../../server/controller-route-access'
import { NextResponse } from 'next/server'
import { localGatewayClient, localOperationReference } from '../../../../server/antifraud-gateway'
import { normalizeQualificationEvidenceIntent } from '../../../../server/qualification-evidence-intent'
import { resolveActiveEvidenceEmployee } from '../../../../server/employee-evidence-subject'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  const access = controllerRouteAccess(request, 'qualification-evidence')
  if (access.response) return access.response
  try {
    const intent = normalizeQualificationEvidenceIntent(await request.json())
    const employeeId = typeof intent.employeeId === 'string' ? intent.employeeId.trim() : ''
    if (!employeeId) throw new TypeError('employee_evidence_reference_invalid')
    const reference = employeeId.startsWith('employee:') ? employeeId : `employee:${employeeId}`
    const client = localGatewayClient()
    const subjectReference = await resolveActiveEvidenceEmployee(client, reference)
    const result = await client.recordQualificationEvidence({
      evidenceId: localOperationReference('qualification-evidence'),
      subjectReference,
      issuer: {
        legalIdentifier: intent.issuer.legalIdentifier,
        jurisdiction: intent.issuer.jurisdiction,
      },
      qualificationReference: `${intent.qualification.identifier.system}|${intent.qualification.identifier.value}`,
      documentCid: intent.evidence.contentId,
      confidentialClaims: {...intent, employeeId: subjectReference},
    })
    return NextResponse.json(result, { status: 201 })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Qualification evidence failed.' }, { status: 400 })
  }
}
