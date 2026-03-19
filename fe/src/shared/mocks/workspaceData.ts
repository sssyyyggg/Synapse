export interface FolderNode {
  id: string;
  name: string;
  children?: FolderNode[];
}

export interface Note {
  id: string;
  title: string;
  folderId: string;
  content: string;
  tags: string[];
  date: string;
}

export interface GraphLink {
  source: string;
  target: string;
}

export const DUMMY_FOLDERS: FolderNode[] = [
  {
    id: 'f1',
    name: 'Research Ideas',
    children: [
      { id: 'f1-1', name: 'Q1 Planning' },
      { id: 'f1-2', name: 'AI Experiments' }
    ]
  },
  {
    id: 'f2',
    name: 'Meeting Notes',
  },
  {
    id: 'f3',
    name: 'Personal Logs',
  }
];

export const DUMMY_NOTES: Note[] = [
  { id: 'n1', title: 'Generative Models Overview', folderId: 'f1-2', content: 'Discussion on Diffusion and Transformers...', tags: ['AI', 'Research'], date: '2026-03-10' },
  { id: 'n2', title: 'D3 Graph Visualization Specs', folderId: 'f1-1', content: 'Force directed graph layout requirements...', tags: ['Frontend', 'D3'], date: '2026-03-12' },
  { id: 'n3', title: 'Synapse Frontend Architecture', folderId: 'f1-1', content: 'React, Vite, Tailwind setup...', tags: ['Architecture'], date: '2026-03-14' },
  { id: 'n4', title: 'Weekly Sync #42', folderId: 'f2', content: 'Discussed project timelines and blocked tasks.', tags: ['Meeting'], date: '2026-03-15' },
  { id: 'n5', title: 'React Planet Implementation', folderId: 'f1-2', content: 'Adding orbit menus to graph nodes.', tags: ['Frontend', 'UI'], date: '2026-03-18' },
  { id: 'n6', title: 'Idea: Graph Database for Notes', folderId: 'f1', content: 'Using Neo4j or similar for note relations.', tags: ['Backend', 'Idea'], date: '2026-03-16' },
  { id: 'n7', title: 'Floating Ideas', folderId: 'f3', content: 'Unlinked thoughts.', tags: ['Personal'], date: '2026-03-19' },
  { id: 'n8', title: 'Side Project A', folderId: 'f3', content: 'Isolated project details.', tags: ['Project'], date: '2026-03-19' },
  { id: 'n9', title: 'Side Project B', folderId: 'f3', content: 'Isolated project part 2.', tags: ['Project'], date: '2026-03-19' },
];

export const DUMMY_LINKS: GraphLink[] = [
  { source: 'n1', target: 'n2' },
  { source: 'n2', target: 'n3' },
  { source: 'n3', target: 'n5' },
  { source: 'n1', target: 'n6' },
  { source: 'n4', target: 'n3' },
  { source: 'n8', target: 'n9' },
];
