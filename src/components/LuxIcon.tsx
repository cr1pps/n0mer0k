const paths={
 gift:'M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8C1 8 5-3 12 8C19-3 23 8 12 8Z',
 ticket:'M2 5h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4zM15 6v2m0 3v2m0 3v2',
 shop:'M4 7h16l1 14H3zM8 9V6a4 4 0 0 1 8 0v3',
 spin:'M3 6h2q3 0 7 6t7 6h2m-3-3 3 3-3 3M3 18h2q2 0 5-4m4-5q3-3 5-3h2m-3-3 3 3-3 3',
 luck:'M12 12C0 8 9-3 12 4c4-7 12 4 0 8zm0 0C16 0 27 9 20 12c7 4-4 12-8 0zm0 0C24 16 15 27 12 20c-4 7-12-4 0-8zm0 0C8 24-3 15 4 12c-7-4 4-12 8 0z',
 task:'M4 7l2 2 4-5m3 3h8M4 17l2 2 4-5m3 3h8'
};
export function LuxIcon({name}:{name:keyof typeof paths}){
 return <svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" fill="none" aria-hidden="true"><path d={paths[name]}/></svg>
}
