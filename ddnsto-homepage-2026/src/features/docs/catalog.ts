export interface Entry {
  path: string;
  label: string;
  headings: string[];
}
export interface Group {
  name: string;
  entries: Entry[];
}
