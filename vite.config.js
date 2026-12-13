import fs from 'fs'
import path from 'path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

function avatarsDirectoryPlugin() {
  const virtualModuleId = 'virtual:avatars'
  const resolvedVirtualModuleId = '\0' + virtualModuleId
  const avatarsDir = path.resolve(process.cwd(), 'public/avatars')

  const readAvatarList = () => {
    try {
      const files = fs
        .readdirSync(avatarsDir)
        .filter((f) => /\.(png|jpe?g|webp|gif|svg)$/i.test(f))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
      return files.map((f) => `/avatars/${f}`)
    } catch {
      return ['/avatars/avatar-1.png']
    }
  }

  return {
    name: 'avatars-directory-plugin',
    resolveId(id) {
      if (id === virtualModuleId) return resolvedVirtualModuleId
    },
    load(id) {
      if (id === resolvedVirtualModuleId) {
        return `export default ${JSON.stringify(readAvatarList())};`
      }
    },
    configureServer(server) {
      server.watcher.add(avatarsDir)
      const invalidate = (file) => {
        if (file && file.startsWith(avatarsDir)) {
          const mod = server.moduleGraph.getModuleById(resolvedVirtualModuleId)
          if (mod) server.moduleGraph.invalidateModule(mod)
        }
      }
      server.watcher.on('add', invalidate)
      server.watcher.on('unlink', invalidate)
    },
  }
}

function questionsDirectoryPlugin() {
  const virtualModuleId = 'virtual:question-files'
  const resolvedVirtualModuleId = '\0' + virtualModuleId
  const questionsDir = path.resolve(process.cwd(), 'public/questions')
  const manifestPath = path.join(questionsDir, 'manifest.json')

  const syncManifestAndList = () => {
    try {
      const files = fs
        .readdirSync(questionsDir)
        .filter((f) => f.toLowerCase().endsWith('.csv'))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
      const nextJson = JSON.stringify({ files }, null, 2) + '\n'
      const currentJson = fs.existsSync(manifestPath) ? fs.readFileSync(manifestPath, 'utf8') : ''
      if (currentJson !== nextJson) {
        fs.writeFileSync(manifestPath, nextJson, 'utf8')
      }
      return files
    } catch {
      return []
    }
  }

  return {
    name: 'questions-directory-plugin',
    buildStart() {
      syncManifestAndList()
    },
    resolveId(id) {
      if (id === virtualModuleId) return resolvedVirtualModuleId
    },
    load(id) {
      if (id === resolvedVirtualModuleId) {
        return `export default ${JSON.stringify(syncManifestAndList())};`
      }
    },
    configureServer(server) {
      syncManifestAndList()
      server.watcher.add(questionsDir)
      const handleChange = (file) => {
        if (file && file.startsWith(questionsDir) && file.toLowerCase().endsWith('.csv')) {
          syncManifestAndList()
          const mod = server.moduleGraph.getModuleById(resolvedVirtualModuleId)
          if (mod) server.moduleGraph.invalidateModule(mod)
        }
      }
      server.watcher.on('add', handleChange)
      server.watcher.on('unlink', handleChange)
    },
  }
}

function customersDirectoryPlugin() {
  const virtualModuleId = 'virtual:customer-sprites'
  const resolvedVirtualModuleId = '\0' + virtualModuleId
  const customersDir = path.resolve(process.cwd(), 'public/customers')

  const readCustomerPairs = () => {
    const sitRe = /(?:^|[-_\s])(sitting|sit|ngoi)(?:$|[-_\s])/i
    const standRe = /(?:^|[-_\s])(standing|stand|order|dung)(?:$|[-_\s])/i
    const stripRe = /(?:[-_\s]+)?(?:sitting|sit|ngoi|standing|stand|order|dung)(?=$|[-_\s])/gi

    const byBase = new Map()
    const dirs = [
      { dir: path.resolve(process.cwd(), 'public/customers'), prefix: '/customers' },
      { dir: path.resolve(process.cwd(), 'public/customer'), prefix: '/customer' },
    ]

    for (const { dir, prefix } of dirs) {
      if (!fs.existsSync(dir)) continue
      const files = fs
        .readdirSync(dir)
        .filter((f) => /\.(png|webp|jpe?g)$/i.test(f))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
      for (const f of files) {
        const stem = f.replace(/\.(png|webp|jpe?g)$/i, '').trim()
        const isSit = sitRe.test(stem)
        const isStand = !isSit && standRe.test(stem)
        const base =
          stem
            .replace(stripRe, '')
            .replace(/[-_\s]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .toLowerCase() || stem.toLowerCase()
        const url = `${prefix}/${f}`
        const entry = byBase.get(base) || { id: base, standUrl: null, sitUrl: null, neutralUrl: null }
        if (isSit) entry.sitUrl = entry.sitUrl || url
        else if (isStand) entry.standUrl = entry.standUrl || url
        else entry.neutralUrl = entry.neutralUrl || url
        byBase.set(base, entry)
      }
    }

    return [...byBase.values()]
      .map((e) => {
        const standUrl = e.standUrl || e.neutralUrl || e.sitUrl || ''
        const sitUrl = e.sitUrl || e.neutralUrl || e.standUrl || ''
        return {
          id: e.id,
          code: e.id,
          standUrl,
          sitUrl,
          orderImg: standUrl,
          standImg: standUrl,
          sitImg: sitUrl,
        }
      })
      .filter((e) => e.standUrl || e.sitUrl)
      .sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true, sensitivity: 'base' }))
  }

  return {
    name: 'customers-directory-plugin',
    resolveId(id) {
      if (id === virtualModuleId) return resolvedVirtualModuleId
    },
    load(id) {
      if (id === resolvedVirtualModuleId) {
        return `export default ${JSON.stringify(readCustomerPairs())};`
      }
    },
    configureServer(server) {
      server.watcher.add(customersDir)
      const invalidate = (file) => {
        if (file && file.startsWith(customersDir)) {
          const mod = server.moduleGraph.getModuleById(resolvedVirtualModuleId)
          if (mod) server.moduleGraph.invalidateModule(mod)
        }
      }
      server.watcher.on('add', invalidate)
      server.watcher.on('unlink', invalidate)
    },
  }
}

function audioDirectoryPlugin() {
  const virtualModuleId = 'virtual:audio-files'
  const resolvedVirtualModuleId = '\0' + virtualModuleId
  const audioDir = path.resolve(process.cwd(), 'public/audio')

  const readAudioList = () => {
    try {
      return fs
        .readdirSync(audioDir)
        .filter((f) => /\.mp3$/i.test(f))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
    } catch {
      return []
    }
  }

  return {
    name: 'audio-directory-plugin',
    resolveId(id) {
      if (id === virtualModuleId) return resolvedVirtualModuleId
    },
    load(id) {
      if (id === resolvedVirtualModuleId) {
        return `export default ${JSON.stringify(readAudioList())};`
      }
    },
    configureServer(server) {
      if (fs.existsSync(audioDir)) {
        server.watcher.add(audioDir)
      }
      const invalidate = (file) => {
        if (file && file.startsWith(audioDir)) {
          const mod = server.moduleGraph.getModuleById(resolvedVirtualModuleId)
          if (mod) server.moduleGraph.invalidateModule(mod)
        }
      }
      server.watcher.on('add', invalidate)
      server.watcher.on('unlink', invalidate)
    },
  }
}

function parseCsvRowCountAndTopic(rawText) {
  const text = rawText.charCodeAt(0) === 0xfeff ? rawText.slice(1) : rawText
  const rows = []
  let row = []
  let field = ''
  let inQuotes = false

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i += 1
        } else {
          inQuotes = false
        }
      } else {
        field += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      row.push(field)
      field = ''
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i += 1
      row.push(field)
      if (row.some((c) => c.trim() !== '')) rows.push(row)
      row = []
      field = ''
    } else if (ch === '\n') {
      row.push(field)
      if (row.some((c) => c.trim() !== '')) rows.push(row)
      row = []
      field = ''
    } else {
      field += ch
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field)
    if (row.some((c) => c.trim() !== '')) rows.push(row)
  }

  if (rows.length <= 1) return { questionCount: 0, topic: '' }
  const headers = rows[0].map((h) => h.trim().toLowerCase())
  const topicIdx = headers.findIndex((h) => h === 'topic' || h === 'theme')
  const firstTopic = topicIdx >= 0 ? (rows[1][topicIdx] || '').trim() : ''
  return {
    questionCount: rows.length - 1,
    topic: firstTopic,
  }
}

function parseExamFileMetadata(relPath, baseUrlPrefix) {
  const normalized = relPath.split(path.sep).join('/')
  const fileName = normalized.split('/').pop() || ''
  const stem = fileName.replace(/\.csv$/i, '')

  const gradeMatch =
    /(?:^|\/)(?:grade|g)[-_ ]?(\d+)(?:\/|[-_ ])/i.exec(normalized) ||
    /(?:^|[-_ ])(?:grade|g)[-_ ]?(\d+)/i.exec(stem)
  const unitMatch =
    /(?:^|[-_ ])(?:unit|u)[-_ ]?(\d+)/i.exec(stem) ||
    /(?:^|[-_ /])(?:unit|u)[-_ ]?(\d+)/i.exec(normalized)
  const testMatch = /(?:^|[-_ ])(?:test|exam|de|t)[-_ ]?(\d+)/i.exec(stem)

  const grade = gradeMatch ? Number(gradeMatch[1]) : null
  const unit = unitMatch ? Number(unitMatch[1]) : 1
  const testNumber = testMatch ? Number(testMatch[1]) : 1

  return {
    id: stem.toLowerCase(),
    fileName,
    url: `${baseUrlPrefix}/${normalized}`,
    grade,
    unit,
    testNumber,
  }
}

function examsDirectoryPlugin() {
  const virtualModuleId = 'virtual:exam-files'
  const resolvedVirtualModuleId = '\0' + virtualModuleId
  const candidateDirs = [
    { dir: path.resolve(process.cwd(), 'public/exams'), prefix: '/exams' },
    { dir: path.resolve(process.cwd(), 'public/exam'), prefix: '/exam' },
  ]

  const walkCsvFiles = (rootDir, currentDir = rootDir, acc = []) => {
    if (!fs.existsSync(currentDir)) return acc
    const entries = fs.readdirSync(currentDir, { withFileTypes: true })
    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name)
      if (entry.isDirectory()) {
        walkCsvFiles(rootDir, fullPath, acc)
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.csv')) {
        acc.push({
          fullPath,
          relPath: path.relative(rootDir, fullPath),
        })
      }
    }
    return acc
  }

  const scanExams = () => {
    const exams = []
    for (const { dir, prefix } of candidateDirs) {
      const found = walkCsvFiles(dir)
      for (const { fullPath, relPath } of found) {
        const meta = parseExamFileMetadata(relPath, prefix)
        if (!meta.grade) continue
        let questionCount = 0
        let topic = ''
        try {
          const raw = fs.readFileSync(fullPath, 'utf8')
          const parsed = parseCsvRowCountAndTopic(raw)
          questionCount = parsed.questionCount
          topic = parsed.topic
        } catch {
          questionCount = 0
        }
        if (questionCount > 0) {
          exams.push({
            ...meta,
            topic,
            questionCount,
          })
        }
      }
    }

    exams.sort((a, b) => {
      if (a.grade !== b.grade) return a.grade - b.grade
      if (a.unit !== b.unit) return a.unit - b.unit
      if (a.testNumber !== b.testNumber) return a.testNumber - b.testNumber
      return a.id.localeCompare(b.id, undefined, { numeric: true, sensitivity: 'base' })
    })

    // Keep public/exams/manifest.json synced for static fallback
    const primaryDir = candidateDirs[0].dir
    if (fs.existsSync(primaryDir)) {
      try {
        const manifestPath = path.join(primaryDir, 'manifest.json')
        const nextJson = JSON.stringify({ exams }, null, 2) + '\n'
        const currentJson = fs.existsSync(manifestPath) ? fs.readFileSync(manifestPath, 'utf8') : ''
        if (currentJson !== nextJson) {
          fs.writeFileSync(manifestPath, nextJson, 'utf8')
        }
      } catch {
        // Ignore manifest write errors in read-only environments
      }
    }

    return exams
  }

  return {
    name: 'exams-directory-plugin',
    buildStart() {
      scanExams()
    },
    resolveId(id) {
      if (id === virtualModuleId) return resolvedVirtualModuleId
    },
    load(id) {
      if (id === resolvedVirtualModuleId) {
        return `export default ${JSON.stringify(scanExams())};`
      }
    },
    configureServer(server) {
      for (const { dir } of candidateDirs) {
        if (fs.existsSync(dir)) {
          server.watcher.add(dir)
        }
      }
      const handleChange = (file) => {
        if (
          file &&
          file.toLowerCase().endsWith('.csv') &&
          candidateDirs.some(({ dir }) => file.startsWith(dir))
        ) {
          scanExams()
          const mod = server.moduleGraph.getModuleById(resolvedVirtualModuleId)
          if (mod) server.moduleGraph.invalidateModule(mod)
        }
      }
      server.watcher.on('add', handleChange)
      server.watcher.on('change', handleChange)
      server.watcher.on('unlink', handleChange)
    },
  }
}

export default defineConfig({
  base: '/',
  plugins: [
    react(),
    avatarsDirectoryPlugin(),
    questionsDirectoryPlugin(),
    customersDirectoryPlugin(),
    audioDirectoryPlugin(),
    examsDirectoryPlugin(),
  ],
  build: {
    outDir: 'dist',
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
})
