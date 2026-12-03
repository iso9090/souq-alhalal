// Refresh the HTTP cache before discarding the current page's ES module map.
// Does not clear credentials, localStorage, drafts, or application data.
export async function refreshReleaseAssets({fetchImpl=fetch,base=new URL('../',import.meta.url)}={}) {
 const manifest=await fetchImpl(new URL('melkak/release-assets.json',base),{cache:'reload'});
 if(!manifest.ok)throw Error('UPDATE_UNAVAILABLE');
 const files=await manifest.json();
 if(!Array.isArray(files)||!files.length||files.length>200||files.some(file=>typeof file!=='string'||! /^(?:melkak\/)?[a-z0-9-]+\.(?:js|css)$/.test(file)))throw Error('UPDATE_UNAVAILABLE');
 for(const file of files){const response=await fetchImpl(new URL(file,base),{cache:'reload'});if(!response.ok)throw Error('UPDATE_UNAVAILABLE');await response.arrayBuffer();}
}
