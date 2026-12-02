// Flow contract: an identity document is stored only for an active employee in the authorized directory, then linked by its verified digest to that exact employee.
import { expect, it, vi } from 'vitest'
import type { AntifraudGatewayClient } from 'antifraud-sdk-node-ts'
import * as identities from '../src/server/employee-identity-document'

const bytes = new TextEncoder().encode('%PDF-1.4\nidentity evidence fixture\n%%EOF\n')
const employee = 'employee:fixture'
const file = new File([bytes], 'synthetic-evidence.pdf', { type: 'application/pdf' })

function services() {
  const events: string[] = []
  const readControllerResource = vi.fn(async () => {
    events.push('employee')
    return [{ reference: employee, status: 'active' }]
  })
  const storeConfidentialArtifact = vi.fn(async (input: Parameters<AntifraudGatewayClient['storeConfidentialArtifact']>[0]) => {
    events.push('store')
    return { artifact: { artifactId: input.document.documents[0].attachment.contentId, byteCount: bytes.length } }
  })
  const readConfidentialArtifact = vi.fn(async () => {
    events.push('readback')
    return { mediaType: file.type, bytes }
  })
  const recordIdentityEvidence = vi.fn(async (_input: Parameters<AntifraudGatewayClient['recordIdentityEvidence']>[0]) => {
    events.push('link')
    return { transactionId: 'fixture-transaction' }
  })
  const client = { readControllerResource, storeConfidentialArtifact, readConfidentialArtifact, recordIdentityEvidence }
  return { client, events }
}

it('links the verified attachment and keeps document bytes outside the identity record', async () => {
  const { client, events } = services()
  const seal = vi.fn(() => 'protected-fixture')
  await identities.recordEmployeeIdentityDocument({ subjectReference: employee, checkReference: 'check:fixture', file },
    { client: client as never, seal })
  expect(client.readControllerResource).toHaveBeenCalledWith('employees', { reference: employee })
  expect(events).toEqual(['employee', 'store', 'readback', 'link'])
  const request = client.recordIdentityEvidence.mock.calls[0]![0]
  expect(request).toMatchObject({
    subjectReference: employee,
    targets: [{ kind: 'subject' }],
    evidence: [{ attachments: [{ contentId: expect.stringMatching(/^z/u), digestAlgorithm: 'sha3-384', digest: expect.any(String) }] }],
  })
  expect(JSON.stringify(request)).not.toContain('%PDF')
})

it('rejects an employee outside the verified directory before uploading a document', async () => {
  const { client } = services()
  await expect(identities.recordEmployeeIdentityDocument({ subjectReference: 'employee:other', checkReference: 'check:fixture', file },
    { client: client as never, seal: vi.fn() })).rejects.toThrow('employee_identity_subject_forbidden')
  expect(client.storeConfidentialArtifact).not.toHaveBeenCalled()
  expect(client.recordIdentityEvidence).not.toHaveBeenCalled()
})
