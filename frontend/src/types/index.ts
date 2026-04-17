export type Job = {
  id: string
  title: string
  completed: boolean
}

export type Columns = {
  [key: string]: Job[]
}