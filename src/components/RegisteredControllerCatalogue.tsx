'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import type { WorkforceClient } from 'sos-sdk-node-ts/workforce-client'
import { FirebasePhoneSignIn, type FirebaseWebConfig } from './FirebasePhoneSignIn'

export function RegisteredControllerCatalogue({ firebase, virtualPhoneTest }: {
  firebase: FirebaseWebConfig
  virtualPhoneTest: boolean
}) {
  return <FirebasePhoneSignIn firebase={firebase} name="tenant-catalogue" title="Organization controller sign-in"
    virtualPhoneTest={virtualPhoneTest}>
    {getToken => <CatalogueEditor getToken={getToken}/>}
  </FirebasePhoneSignIn>
}

type Offerings = Awaited<ReturnType<WorkforceClient['getPublishedOfferings']>>
type History = Awaited<ReturnType<WorkforceClient['getOfferingHistory']>>
type OfferingReference = Pick<Parameters<WorkforceClient['getOfferingHistory']>[0], 'type' | 'id'>

function CatalogueEditor({ getToken }: { getToken: () => Promise<string> }) {
  const [offerings, setOfferings] = useState<Offerings>()
  const [document, setDocument] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [history, setHistory] = useState<History>()

  const requestCatalogue = useCallback(async ({ method = 'GET', body, signal, reference }: {
    method?: 'GET' | 'PUT' | 'DELETE'
    body?: string
    signal?: AbortSignal
    reference?: OfferingReference
  } = {}) => {
    const token = await getToken()
    const query = reference ? `?${new URLSearchParams(reference)}` : ''
    const response = await fetch(`/api/controller/catalogue${query}`, {
      method, body, signal,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'The catalogue could not be loaded.')
    return data
  }, [getToken])

  useEffect(() => {
    const abort = new AbortController()
    requestCatalogue({ signal: abort.signal }).then(result => {
      if (!abort.signal.aborted) setOfferings(result.offerings)
    }).catch(cause => {
      if (!abort.signal.aborted) setError(cause.message)
    })
    return () => abort.abort()
  }, [requestCatalogue])

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setStatus('')
    try {
      const result = await requestCatalogue({ method: 'PUT', body: document })
      setOfferings(result.offerings)
      setStatus('Catalogue published.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Publication failed.')
    } finally {
      setBusy(false)
    }
  }

  async function loadHistory(reference: OfferingReference) {
    setBusy(true)
    setError('')
    try {
      setHistory(await requestCatalogue({ reference }))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The offering history could not be loaded.')
    } finally {
      setBusy(false)
    }
  }

  async function withdraw(reference: OfferingReference, name: string) {
    if (!window.confirm(`Withdraw ${name} from the public catalogue?`)) return
    setBusy(true)
    setError('')
    setStatus('')
    try {
      await requestCatalogue({ method: 'DELETE', body: JSON.stringify(reference) })
      setOfferings(current => current?.filter(item => item.type !== reference.type || item.id !== reference.id))
      setStatus('Offering withdrawn.')
      const [current, versions] = await Promise.all([requestCatalogue(), requestCatalogue({ reference })])
      setOfferings(current.offerings)
      setHistory(versions)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The catalogue could not be updated.')
    } finally {
      setBusy(false)
    }
  }

  return <section aria-labelledby="catalogue-title">
    <h1 id="catalogue-title">Organization catalogue</h1>
    {error && <p role="alert">{error}</p>}
    {status && <p role="status">{status}</p>}
    {offerings && <>
      <form onSubmit={publish}>
        <label>Catalogue document <textarea value={document} required rows={10}
          onChange={event => setDocument(event.target.value)}/></label>
        <button type="submit" disabled={busy}>Publish catalogue entries</button>
      </form>
      <h2>Published offerings</h2>
      {offerings.length ? <ul>{offerings.map(offering => <li key={`${offering.type}:${offering.id}`}>
        <strong>{offering.name}</strong> · {offering.type}
        {(offering.type === 'Product' || offering.type === 'Service') && <button
          type="button" disabled={busy} onClick={() => void withdraw({ type: offering.type as OfferingReference['type'], id: offering.id }, offering.name)}
        >Withdraw {offering.name}</button>}
      </li>)}</ul> : <p>No published offerings.</p>}
      <form onSubmit={event => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        const type = data.get('type')
        const id = data.get('id')
        if ((type === 'Product' || type === 'Service') && typeof id === 'string') void loadHistory({ type, id })
      }}>
        <label>Offering type <select name="type"><option>Product</option><option>Service</option></select></label>
        <label>Offering ID <input name="id" required maxLength={2000}/></label>
        <button type="submit" disabled={busy}>Look up version history</button>
      </form>
      {history && <section aria-labelledby="offering-history-title">
        <h2 id="offering-history-title">Offering history</h2>
        {history.versions.length ? <ul>{history.versions.map((version, index) => <li key={`${version.versionId}:${index}`}>
          <details>
            <summary>{String(version.offering.name)} · {version.status} · {version.recordedAt ?? version.versionId}</summary>
            <p>Version {version.versionId}</p>
            <pre>{JSON.stringify(version.offering, null, 2)}</pre>
          </details>
        </li>)}</ul> : <p>No versions recorded.</p>}
      </section>}
    </>}
  </section>
}
