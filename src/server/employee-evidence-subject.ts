import type { AntifraudGatewayClient } from 'antifraud-sdk-node-ts'

export async function resolveActiveEvidenceEmployee(
  client: Pick<AntifraudGatewayClient, 'readControllerResource'>,
  reference: string,
): Promise<string> {
  const matches = await client.readControllerResource('employees', { reference })
  const employee = matches[0]
  if (matches.length !== 1 || employee?.reference !== reference || employee.status !== 'active') {
    throw new Error('employee_identity_subject_forbidden')
  }
  return employee.reference
}
