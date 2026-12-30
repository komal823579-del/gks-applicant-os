import { useDocumentRecords } from '../../data/useDocuments'
import { useRoadmapRecords } from '../../data/useRoadmap'

/**
 * The person's tasks and documents, for the names of a deadline's links and the lists to link from. Read once and
 * shared with My roadmap and My documents; null until read (or when they can't be read: links are a detail, so the
 * deadline pages carry on without them).
 */
export function useLinkRecords(uid: string) {
  const roadmap = useRoadmapRecords(uid).load
  const documents = useDocumentRecords(uid).load
  return {
    tasks: roadmap.state === 'loaded' ? roadmap.tasks : null,
    documents: documents.state === 'loaded' ? documents.records : null,
  }
}
