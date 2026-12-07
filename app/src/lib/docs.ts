import { DOCS_BUCKET } from '@/lib/config'
import { supabase, must } from '@/lib/supabase'
import type { Document } from '@/lib/types'

async function sha256(file: File): Promise<string | null> {
  try {
    const buf = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
  } catch {
    return null
  }
}

/** Uploads a file to the private bucket under <case_id>/ and records it in ob_documents. */
export async function uploadDocument(args: {
  caseId: string
  file: File
  documentType: string
  driverId?: string | null
  truckId?: string | null
}): Promise<Document> {
  const { caseId, file, documentType } = args
  if (file.size > 25 * 1024 * 1024) throw new Error('Files are limited to 25 MB.')
  const safe = file.name.replace(/[^\w.\-]+/g, '_').slice(-80) || 'file'
  const path = `${caseId}/${crypto.randomUUID()}-${safe}`
  const up = await supabase.storage.from(DOCS_BUCKET).upload(path, file, {
    contentType: file.type || 'application/octet-stream',
    upsert: false,
  })
  if (up.error) throw new Error(up.error.message)
  return must(
    await supabase
      .from('ob_documents')
      .insert({
        case_id: caseId,
        driver_id: args.driverId ?? null,
        truck_id: args.truckId ?? null,
        document_type: documentType,
        storage_path: path,
        original_name: file.name,
        mime_type: file.type || 'application/octet-stream',
        size_bytes: file.size,
        sha256: await sha256(file),
        source: 'upload',
      })
      .select()
      .single(),
  ) as Document
}

/** Opens a stored file through a short-lived signed link. */
export async function openDocument(path: string) {
  // Open the tab first so pop-up blockers allow it, then point it at the signed link.
  const tab = window.open('about:blank', '_blank')
  const { data, error } = await supabase.storage.from(DOCS_BUCKET).createSignedUrl(path, 300)
  if (error || !data) {
    tab?.close()
    alert(`Could not open the file: ${error?.message ?? 'unknown error'}`)
    return
  }
  if (tab) tab.location.href = data.signedUrl
  else window.location.href = data.signedUrl
}
