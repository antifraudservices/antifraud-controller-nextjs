// Flow contract: the Controller BFF accepts a governed classification and resolves the exact active employee through the gateway directory before recording an employer attestation.
import { afterEach, describe, expect, it, vi } from 'vitest'

import { POST as recordQualification } from '../src/app/api/evidence/qualification/route'
import { normalizeQualificationEvidenceIntent } from '../src/server/qualification-evidence-intent'

const intent = {
  employeeId: 'employee:one',
  qualification: {
    title: 'Example degree', type: 'degree',
    identifier: { system: 'https://issuer.example/credentials', value: 'DEGREE-001' },
    classification: {
      system: 'https://data.europa.eu/snb/education-level', version: 'demo-2026-10',
      code: 'synthetic-bachelor-001', display: 'Bachelor-level synthetic qualification',
    },
  },
  issuer: { organizationReference: 'organization:issuer', legalIdentifier: 'ISSUER-1', jurisdiction: 'ES' },
  evidence: { reference: 'artifact:one', contentId: 'zOpaque', mediaType: 'application/pdf', fileName: 'degree.pdf' },
  assertionKind: 'employer-attestation',
}

describe('qualification evidence intent', () => {
  it('normalizes and retains the canonical classification identity', () => {
    expect(normalizeQualificationEvidenceIntent(intent).qualification.classification).toEqual(intent.qualification.classification)
  })

  it('rejects a translated label without system and code', () => {
    expect(() => normalizeQualificationEvidenceIntent({
      ...intent,
      qualification: {...intent.qualification, classification: {display: 'Grado'}},
    })).toThrow(/classification system must not be empty/i)
  })
})

describe('qualification evidence provider boundary', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  function recordWithDirectory(employees: readonly unknown[], employeeId = intent.employeeId) {
    vi.stubEnv('CONTROLLER_DEMO_MODE', 'true')
    vi.stubEnv('CONTROLLER_PORTAL_HOST_PROFILES_JSON', undefined)
    vi.stubEnv('ANTIFRAUD_GATEWAY_BASE_URL', 'https://gateway.example.invalid')
    vi.stubEnv('ANTIFRAUD_GATEWAY_BEARER', 'synthetic-controller-credential')
    const calls: {path: string; body?: Record<string, unknown>}[] = []
    vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
      const url = new URL(input)
      expect(new Headers(init?.headers).get('authorization')).toBe('Bearer synthetic-controller-credential')
      calls.push({path: url.pathname + url.search, ...(init?.body ? {body: JSON.parse(String(init.body))} : {})})
      return Response.json(url.pathname === '/v1/controller/employees' ? employees : {transactionId: 'tx:qualification'})
    })
    const result = recordQualification(new Request('http://localhost/api/evidence/qualification', {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({...intent, employeeId}),
    }))
    return {calls, result}
  }

  it.each(['employee:one', 'one'])('submits the exact active employee for input %s', async employeeId => {
    const {calls, result} = recordWithDirectory([{reference: intent.employeeId, status: 'active'}], employeeId)
    expect((await result).status).toBe(201)
    expect(calls.map(call => call.path)).toEqual([
      '/v1/controller/employees?reference=employee%3Aone', '/v1/education/qualification-evidence',
    ])
    expect(calls[1]?.body).toMatchObject({
      subjectReference: intent.employeeId,
      confidentialClaims: {employeeId: intent.employeeId},
    })
  })

  it('does not request issuance or write evidence for an inactive employee', async () => {
    const {calls, result} = recordWithDirectory([{reference: intent.employeeId, status: 'inactive'}])
    expect((await result).status).toBe(400)
    expect(calls.map(call => call.path)).toEqual(['/v1/controller/employees?reference=employee%3Aone'])
  })
})
