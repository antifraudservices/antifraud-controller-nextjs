import type { AntifraudGatewayClient } from 'antifraud-sdk-node-ts'
import { localOperationReference } from './antifraud-gateway'
import { createLocalEvidenceAttachment, MAX_LOCAL_EVIDENCE_BYTES } from './evidence-attachment'
import { resolveActiveEvidenceEmployee } from './employee-evidence-subject'

type Client = Pick<AntifraudGatewayClient,
  'readControllerResource' | 'storeConfidentialArtifact' | 'readConfidentialArtifact' | 'recordIdentityEvidence'>

/** Local controller workflow. The gateway supplies the scoped employee directory and attestor authority. */
export async function recordEmployeeIdentityDocument(input: Readonly<{
  subjectReference: string
  checkReference: string
  file: File
}>, services: Readonly<{ client: Client; seal(value: unknown): string }>) {
  const reference = input.subjectReference.trim()
  const checkReference = input.checkReference.trim()
  if (!reference || !checkReference || reference.length > 256 || checkReference.length > 256) {
    throw new TypeError('employee_identity_evidence_reference_invalid')
  }
  if (input.file.size === 0 || input.file.size > MAX_LOCAL_EVIDENCE_BYTES) {
    throw new TypeError('employee_identity_document_size_invalid')
  }
  const subjectReference = await resolveActiveEvidenceEmployee(services.client, reference)
  const attachment = await createLocalEvidenceAttachment({
    bytes: new Uint8Array(await input.file.arrayBuffer()),
    fileName: input.file.name,
    mediaType: input.file.type,
  }, services.client)
  const target = { kind: 'subject' } as const
  const evidence = {
    id: checkReference,
    type: 'document',
    observedAt: new Date().toISOString(),
    checks: [{ checkMethod: 'controller-reviewed-evidence', checkId: checkReference }],
    attachments: [attachment.evidenceReference],
  }
  return services.client.recordIdentityEvidence({
    operationId: localOperationReference('identity-evidence'),
    subjectReference,
    targets: [target],
    evidence: [evidence],
    encryptedClaims: services.seal({ subjectReference, target, evidence }),
  })
}
