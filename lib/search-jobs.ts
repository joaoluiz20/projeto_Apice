export type SearchJob = {
  ownerId: string
  progress: number
  messages: string[]
  leadIds: number[]
  done: boolean
  error?: string
}

export const jobs = new Map<string, SearchJob>()
