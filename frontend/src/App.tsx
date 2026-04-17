import { useEffect, useState } from 'react'

import {
  DndContext,
  pointerWithin,
  useDroppable,
  DragOverlay
} from '@dnd-kit/core'
import type { DragEndEvent, DragStartEvent } from '@dnd-kit/core'

import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove
} from '@dnd-kit/sortable'

import { CSS } from '@dnd-kit/utilities'

import type { Job, Columns } from './types'
import { distributeEqually } from './utils/distribute'

// ===== MAIN =====
export default function App() {
  const [columns, setColumns] = useState<Columns>({})
  const [activeId, setActiveId] = useState<string | null>(null)

  // ดึงข้อมูลสถานะงานล่าสุดจาก Backend จัดกลุ่มตามรายชื่อ Messenger
  const loadData = () => {
    fetch('http://localhost:3000/jobs/grouped?t=' + new Date().getTime(), { cache: 'no-store' })
      .then(res => res.json())
      .then(data => setColumns(data))
  }

  useEffect(() => {
    loadData()
    // 🔄 ดึงข้อมูลใหม่ทุกๆ 3 วินาที เพื่อดูว่ามี messenger สแกนงานเข้ามาใหม่หรือไม่ (Polling)
    const intervalId = setInterval(() => {
      loadData()
    }, 3000)

    return () => clearInterval(intervalId) // ลบ interval เมื่อเปลี่ยนหน้า
  }, [])

  // ค้นหาว่างาน (job.id) ปัจจุบันตกอยู่ที่กล่องของ Messenger คนไหน
  const findColumn = (id: string): string | undefined => {
    return Object.keys(columns).find(col =>
      columns[col].some(item => item.id === id)
    )
  }

  // ทำงานเมื่อเริ่มคลิกลากงาน (จดจำ ID งานที่กำลังลาก)
  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(String(event.active.id))
  }

  // ดึงชื่อของงาน (title) ที่กำลังถูกลากอยู่ เพื่อนำไปแสงผลตอนโคลนนิ่งกล่อง (DragOverlay)
  const getActiveJob = () => {
    for (const col of Object.values(columns)) {
      const job = col.find(j => j.id === activeId)
      if (job) return job
    }
    return null
  }

  // ทำงานเมื่อผู้ใช้ปล่อยเมาส์วางงานลงในกล่อง (หรือที่ว่าง)
  const handleDragEnd = (event: DragEndEvent) => {
    setActiveId(null) // รีเซ็ตสถานะการลาก

    const { active, over } = event
    if (!over) return

    const activeId = String(active.id)
    const overId = String(over.id)

    const fromCol = findColumn(activeId)
    let toCol = findColumn(overId)

    if (!toCol && overId === 'trash') {
      toCol = 'trash'
    } else if (!toCol && columns[overId]) {
      toCol = overId
    }

    if (!fromCol || !toCol) return

    // กรณีที่ลากลงถังขยะ
    if (toCol === 'trash') {
      const fromItems = [...columns[fromCol]]
      setColumns({
        ...columns,
        [fromCol]: fromItems.filter(i => i.id !== activeId)
      })

      fetch('http://localhost:3000/jobs/move', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId: activeId, newUserId: 'trash' }) // backend will set userId = 'trash' causing it to vanish
      }).then(loadData)
      return
    }

    // reorder
    if (fromCol === toCol) {
      const items = columns[fromCol]
      const oldIndex = items.findIndex(i => i.id === activeId)
      const newIndex = items.findIndex(i => i.id === overId)

      if (oldIndex === -1 || newIndex === -1) return

      setColumns({
        ...columns,
        [fromCol]: arrayMove(items, oldIndex, newIndex)
      })

      return
    }

    // กรณีที่ลากงานกระโดดข้ามกล่อง Messenger (มูฟไปให้คนอื่น)
    const fromItems = [...columns[fromCol]]
    const toItems = [...columns[toCol]]

    const moving = fromItems.find(i => i.id === activeId)
    if (!moving) return

    setColumns({
      ...columns,
      [fromCol]: fromItems.filter(i => i.id !== activeId),
      [toCol]: [...toItems, moving]
    })

    fetch('http://localhost:3000/jobs/move', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobId: activeId, newUserId: toCol })
    }).then(loadData)
  }

  // แจกงานใหม่ให้ทุกคนเท่าๆ กันเมื่อกดปุ่มระบบจัดสรร
  const handleDistribute = () => {
    const newColumns = distributeEqually(columns)
    setColumns(newColumns)

    // ซิงค์ข้อมูลกับ Backend โดยยิง API ไปบอกว่าแต่ละงานอยู่กับใครแล้ว
    const promises: Promise<Response>[] = []
    Object.entries(newColumns).forEach(([colId, items]) => {
      items.forEach(job => {
        promises.push(
          fetch('http://localhost:3000/jobs/move', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ jobId: job.id, newUserId: colId })
          })
        )
      })
    })

    Promise.all(promises).then(() => {
      console.log('✅ แจกงานและซิงค์ข้อมูลกับ Backend เรียบร้อย')
    }).catch(err => {
      console.error('❌ แจกงานสำเร็จ แต่ซิงค์ Backend พลาด', err)
    })
  }

  // เคลียร์งานทั้งหมดกลับไปเป็นค่าว่าง
  const handleClear = () => {
    if (window.confirm('ยืนยันที่จะเคลียร์งานทั้งหมดออกจาก Dashboard ใช่หรือไม่?')) {
      fetch('http://localhost:3000/jobs/clear', {
        method: 'POST',
      }).then(() => {
        loadData()
      })
    }
  }

  return (
    <div style={{ padding: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h2 style={{ margin: 0 }}>📦 Messenger Dashboard</h2>
        <div style={{ display: 'flex', gap: 10 }}>
          <button 
            onClick={handleClear}
            style={{ padding: '8px 16px', background: '#dc3545', color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer' }}>
            🗑️ เคลียร์งานทั้งหมด
          </button>
          <button 
            onClick={handleDistribute}
            style={{ padding: '8px 16px', background: '#007bff', color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer' }}>
            แบ่งงานให้เท่ากัน
          </button>
        </div>
      </div>

      <DndContext
        collisionDetection={pointerWithin}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div style={{ display: 'flex', gap: 20 }}>
          {Object.entries(columns).map(([colId, items]) => (
            <Column key={colId} id={colId} items={items} />
          ))}
        </div>

        <DragOverlay>
          {activeId ? (
            <JobCard title={getActiveJob()?.id || ''} completed={getActiveJob()?.completed || false} />
          ) : null}
        </DragOverlay>
        
        <TrashBin />
      </DndContext>
    </div>
  )
}

// ===== COLUMN =====
// คอมโพเนนต์กล่องบรรจุงานของ Messenger 1 คน (มีคุณสมบัติ Droppable = โยนงานเข้าได้)
function Column({ id, items }: { id: string; items: Job[] }) {
  const { setNodeRef } = useDroppable({ id })

  return (
    <div
      ref={setNodeRef}
      style={{
        width: 220,
        minHeight: 350,
        background: '#f4f4f4',
        padding: 10,
        borderRadius: 10
      }}
    >
      <h3>{id} ({items.length})</h3>

      <SortableContext
        items={items.map(i => i.id)}
        strategy={verticalListSortingStrategy}
      >
        {items.map(item => (
          <Item key={item.id} id={item.id} title={item.id} completed={item.completed} />
        ))}
      </SortableContext>
    </div>
  )
}

// ===== ITEM =====
// คอมโพเนนต์แสดง UI ของตัวการ์ดงาน (แยกออกมาเพื่อให้ DragOverlay เรียกใช้โคลนนิ่งได้ง่าย)
function JobCard({ title, completed, style, refProp, ...props }: any) {
  return (
    <div
      ref={refProp}
      style={{
        padding: 10,
        margin: '5px 0',
        background: completed ? '#e0e0e0' : 'white',
        borderRadius: 8,
        border: '1px solid #ccc',
        opacity: completed ? 0.6 : 1,
        ...style
      }}
      {...props}
    >
      {title} {completed && '✅'}
    </div>
  )
}

// คอมโพเนนต์ตัวการ์ดที่ลากได้จริง (นำ JobCard มาสวมความชำนาญ Sortable ให้คลิกลากได้)
function Item({ id, title, completed }: { id: string; title: string; completed: boolean }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition
  } = useSortable({ id })

  return (
    <JobCard
      refProp={setNodeRef}
      title={title}
      completed={completed}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        cursor: 'grab'
      }}
      {...attributes}
      {...listeners}
    />
  )
}

// ===== TRASH BIN =====
function TrashBin() {
  const { setNodeRef, isOver } = useDroppable({ id: 'trash' })

  return (
    <div
      ref={setNodeRef}
      style={{
        position: 'fixed',
        bottom: 30,
        right: 30,
        width: 120,
        height: 120,
        backgroundColor: isOver ? '#ffe6e6' : '#fff',
        border: `3px dashed ${isOver ? '#dc3545' : '#ccc'}`,
        borderRadius: 15,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        flexDirection: 'column',
        boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
        zIndex: 1000,
        transition: 'all 0.2s'
      }}
    >
      <span style={{ fontSize: 40, opacity: isOver ? 1 : 0.5 }}>🗑️</span>
      <span style={{ color: isOver ? '#dc3545' : '#999', fontWeight: 'bold', marginTop: 5 }}>ลบทิ้ง</span>
    </div>
  )
}