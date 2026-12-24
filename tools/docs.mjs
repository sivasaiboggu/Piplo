import { marked } from 'marked'
import { readFileSync, writeFileSync } from 'node:fs'
const src = readFileSync('README.md', 'utf8')
const headings = []
const markup = marked
  .parse(src)
  .replace(
    /<p>(<a [^\n]+)<\/p>/g,
    (_, row) => '<p class="links">' + row.replaceAll(' · ', '') + '</p>',
  )
  .replace(/<h2>(.*?)<\/h2>/g, (_, label) => {
    const id = label.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    headings.push(`<a href="#${id}">${label}</a>`)
    return `<h2 id="${id}">${label}</h2>`
  })
writeFileSync('web/README.md', src)
writeFileSync(
  'web/guide/index.html',
  `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Piplo — Browser guide</title>
<meta name="description" content="Install Piplo for Windows, adjust ad blocking, read and compare articles, and build from source.">
<link rel="icon" href="../app/assets/pip.svg">
<link rel="stylesheet" href="../app/base.css">
<link rel="stylesheet" href="guide.css">
</head>
<body id="top">
<header><a class="logo" href="../"><span class="pip"></span>piplo</a><a href="../app/">Open web preview <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 13 13 3M3 3h10v10" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></a></header>
<div class="page">
<nav aria-label="Guide sections"><a href="#top">Browser guide</a>${headings.join('')}</nav>
<main>${markup}</main>
</div>
</body></html>\n`,
)
