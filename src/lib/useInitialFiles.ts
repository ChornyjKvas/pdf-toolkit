import { useEffect, useRef } from 'react'

/** Queue the initial selection after mount so StrictMode can cancel its trial mount. */
export function useInitialFiles(files: File[] | undefined, select: (files: File[]) => Promise<void>) {
  const initial = useRef({ files, select })
  useEffect(() => {
    let active = true
    const { files, select } = initial.current
    if (files?.length) queueMicrotask(() => { if (active) void select(files) })
    return () => { active = false }
  }, [])
}
