import { controllerRouteAccess } from '../../../../server/controller-route-access'
import { NextResponse } from 'next/server'
import { localGatewayClient, localOperationReference, sealLocalClaims } from '../../../../server/antifraud-gateway'

import { recordEmployeeIdentityDocument } from '../../../../server/employee-identity-document'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  const access = controllerRouteAccess(request, 'identity-evidence')
  if (access.response) return access.response
  try {
    if (request.headers.get('content-type')?.startsWith('multipart/form-data')) {
      if (process.env.NODE_ENV === 'production') {
        return NextResponse.json({ error: 'employee_identity_document_requires_registered_controller' }, { status: 501 })
      }
      const form = await request.formData()
      const subjectReference = form.get('subjectReference')
      const checkReference = form.get('checkReference')
      const file = form.get('file')
      const fields = ['subjectReference', 'checkReference', 'file']
      if (typeof subjectReference !== 'string' || typeof checkReference !== 'string' || !(file instanceof File)
        || Array.from(form.keys()).some(key => !fields.includes(key))
        || fields.some(key => form.getAll(key).length !== 1)) {
        return NextResponse.json({ error: 'employee_identity_document_input_invalid' }, { status: 400 })
      }
      const result = await recordEmployeeIdentityDocument({ subjectReference, checkReference, file }, {
        client: localGatewayClient(), seal: sealLocalClaims,
      })
      return NextResponse.json({ transactionId: result.transactionId }, { status: 201 })
    }

    const intent = await request.json() as {
      subjectReference: string
      target: Readonly<Record<string, unknown>>
      checkReference: string
    }
    const operationId = localOperationReference('identity-evidence')
    const result = await localGatewayClient().recordIdentityEvidence({
      operationId,
      subjectReference: intent.subjectReference,
      targets: [intent.target],
      evidence: [{
        id: intent.checkReference,
        type: 'document',
        observedAt: new Date().toISOString(),
        checks: [{ checkMethod: 'controller-reviewed-evidence', checkId: intent.checkReference }],
      }],
      encryptedClaims: sealLocalClaims(intent),
    })
    return NextResponse.json(result, { status: 201 })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Identity evidence failed.' }, { status: 400 })
  }
}
