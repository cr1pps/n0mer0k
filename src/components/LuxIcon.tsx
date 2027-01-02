const paths={
 play:'M7 5h10c3 0 4 4 5 12 0 3-2 4-4 2l-3-3H9l-3 3c-2 2-4 1-4-2C3 9 4 5 7 5ZM6 11h4m-2-2v4m7-1h.2m2.5-2h.2',
 garage:'M2 20V8l10-5 10 5v12M6 19v-4l2-4h8l2 4v4H6Zm0-4h12M8 19v2m8-2v2',
 market:'M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0ZM5 14v6h14v-6M10 20v-4h4v4',
 event:'M4 6h16v15H4ZM8 3v5m8-5v5M4 10h16M9 15l2 2 4-4',
 more:'M5 11a1 1 0 1 0 0 2 1 1 0 1 0 0-2m7 0a1 1 0 1 0 0 2 1 1 0 1 0 0-2m7 0a1 1 0 1 0 0 2 1 1 0 1 0 0-2',
 scene:'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM3 17l6-6 5 5 3-3 4 4M16 8h.2',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
 gift:'M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8C1 8 5-3 12 8C19-3 23 8 12 8Z',
 ticket:'M2 5h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4zM15 6v2m0 3v2m0 3v2',
 shop:'M4 7h16l1 14H3zM8 9V6a4 4 0 0 1 8 0v3',
 spin:'M3 6h2q3 0 7 6t7 6h2m-3-3 3 3-3 3M3 18h2q2 0 5-4m4-5q3-3 5-3h2m-3-3 3 3-3 3',
 luck:'M12 12C0 8 9-3 12 4c4-7 12 4 0 8zm0 0C16 0 27 9 20 12c7 4-4 12-8 0zm0 0C24 16 15 27 12 20c-4 7-12-4 0-8zm0 0C8 24-3 15 4 12c-7-4 4-12 8 0z',
 task:'M4 7l2 2 4-5m3 3h8M4 17l2 2 4-5m3 3h8'
};
export type LuxSymbol=keyof typeof paths;
export function LuxIcon({name,className}:{name:LuxSymbol;className?:string}){
 return <svg className={className} width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" fill="none" aria-hidden="true"><path d={paths[name]}/></svg>
}
