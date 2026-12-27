import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitepress'

function courseGroups() {
  const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../courses')
  const groups = {
    CSCI: [],
    SITE: [],
    ENCE: [],
    'MATH & PHYS': [],
  }
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.md') && f !== 'index.md').sort()) {
    const raw = fs.readFileSync(path.join(dir, file), 'utf8')
    if (!raw.includes('/syllabi/')) continue
    const slug = file.slice(0, -3)
    const dept = slug.split('-')[0].toUpperCase()
    const match = raw.match(/^title:\s*"([^"]+)"/m)
    const full = match ? match[1] : slug.replace('-', ' ').toUpperCase()
    const [code, ...rest] = full.split(' — ')
    const shortName = rest.join(' — ')
    const text = shortName ? `${code} ${shortName}` : code
    const item = { text, link: `/courses/${slug}` }
    if (dept === 'CSCI') groups.CSCI.push(item)
    else if (dept === 'SITE') groups.SITE.push(item)
    else if (dept === 'ENCE') groups.ENCE.push(item)
    else groups['MATH & PHYS'].push(item)
  }
  return Object.entries(groups).filter(([, items]) => items.length > 0).map(([text, items]) => ({
    text,
    collapsed: false,
    items,
  }))
}

export default defineConfig({
  title: 'ADA SITE Wiki',
  description: 'Student-maintained description and syllabi of courses for ADA University.',
  appearance: true,
  themeConfig: {
    nav: [
      { text: 'Home', link: '/' },
      { text: 'BS in CS', link: '/cs/' },
      { text: 'BS in IT', link: '/it/' },
      { text: 'Course Map', link: '/map' },
      { text: 'Contributing', link: '/contributing' },
    ],
    sidebar: [
      { text: 'Home', link: '/' },
      { text: 'Course Map', link: '/map' },
      {
        text: 'Programs',
        collapsed: false,
        items: [
          { text: 'BS in Computer Science', link: '/cs/' },
          { text: 'BS in Information Technologies', link: '/it/' },
        ],
      },
      {
        text: 'Courses',
        collapsed: false,
        items: courseGroups(),
      },
      {
        text: 'Meta',
        collapsed: false,
        items: [
          { text: 'Contributing', link: '/contributing' },
          { text: 'Course Template', link: '/template' },
        ],
      },
    ],
    outline: {
      level: [2, 3],
      label: 'On this page',
    },
    search: {
      provider: 'local',
    },
    editLink: {
      pattern: 'https://github.com/ada-site-wiki/ada-site-wiki.github.io/edit/main/docs/:path',
      text: 'Edit this page on GitHub',
    },
    footer: {
      message: 'Student-maintained wiki for ADA University SITE.',
    },
  },
})
