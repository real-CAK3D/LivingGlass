// Where the 3D models and their pictures come from. The public site on Vercel is kept small, so there they are read from this project's GitHub Pages; everywhere else (PC, Tailscale) they are read from the folder beside this file.
const HERE = typeof location === 'undefined' || !/\.vercel\.app$/.test(location.hostname);
export const stored = name => new URL(name, HERE ? new URL('./models/', import.meta.url) : 'https://real-cak3d.github.io/LivingGlass/models/');
