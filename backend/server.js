const express = require('express')
const cors = require('cors')

const app = express()
app.use(cors())
app.use(express.json())

let users = []
let jobs = []

// 🔥 GET users
app.get('/users', (req, res) => {
  res.json(users)
})

// 🔥 GET jobs
app.get('/jobs', (req, res) => {
  res.json(jobs)
})

// 🔥 GET grouped
app.get('/jobs/grouped', (req, res) => {
  const grouped = {}

  users.forEach(u => {
    grouped[u] = []
  })

  jobs.forEach(j => {
    if (j.userId && j.userId !== 'trash') {
      if (!grouped[j.userId]) {
        grouped[j.userId] = []
        if (!users.includes(j.userId)) users.push(j.userId)
      }
      grouped[j.userId].push(j)
    }
  })

  res.json(grouped)
})

// 🔥 MOVE job
app.post('/jobs/move', (req, res) => {
  const { jobId, newUserId } = req.body

  if (newUserId && newUserId !== 'trash' && !users.includes(newUserId)) {
    users.push(newUserId)
  }

  const job = jobs.find(j => j.id === jobId)

  if (!job) {
    return res.status(404).json({ message: 'Job not found' })
  }

  job.userId = newUserId

  res.json({ success: true })
})

// 🔥 CREATE job
app.post('/jobs', (req, res) => {
  const { title, userId } = req.body

  const newJob = {
    id: Date.now().toString(),
    title,
    userId,
    completed: false
  }

  jobs.push(newJob)

  res.json(newJob)
})

// 🔥 SCAN job
app.post('/jobs/scan', (req, res) => {
  const { jobId, userId } = req.body
  console.log('📌 Received /jobs/scan -> jobId:', jobId, 'userId:', userId)

  if (userId && !users.includes(userId)) {
    users.push(userId)
  }

  let job = jobs.find(j => j.id === jobId)

  if (!job) {
    console.log('✨ Creating new job:', jobId)
    job = {
      id: jobId,
      title: `งาน: ${jobId}`,
      userId: userId,
      completed: false
    }
    jobs.push(job)
  }

  if (userId) {
    job.userId = userId // Assign to the messenger
    console.log('✅ Assigned job', jobId, 'to', userId)
  }
  job.completed = false // Set as newly incoming

  res.json({ success: true, job })
})

// 🔥 CLEAR jobs (รีเซ็ตงานทั้งหมดให้ว่างเปล่า)
app.post('/jobs/clear', (req, res) => {
  jobs.forEach(job => {
    job.userId = null
    job.completed = false
  })
  res.json({ success: true, message: 'All jobs cleared' })
})

app.listen(3000, '0.0.0.0', () => {
  console.log('🚀 Backend running on http://0.0.0.0:3000')
})