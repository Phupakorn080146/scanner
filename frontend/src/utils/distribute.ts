import type { Columns } from '../types'

/**
 * ฟังก์ชันสำหรับแบ่งงาน (บาลานซ์งาน)
 * วิธีนี้จะรักษางานเดิมไว้กับคนเดิมให้ได้มากที่สุด 
 * โดยจะดึงงานจากคนที่มีเยอะที่สุด ไปให้คนที่มีน้อยที่สุดทีละชิ้น จนกว่าทุกคนจะเท่ากัน
 */
export function distributeEqually(columns: Columns): Columns {
  const messengerIds = Object.keys(columns)
  if (messengerIds.length === 0) return columns

  // สร้าง Copy ของข้อมูลทั้งหมดเพื่อไม่ให้กระทบกับตัวแปรต้นฉบับ
  const newColumns: Columns = {}
  messengerIds.forEach(id => {
    newColumns[id] = [...columns[id]]
  })

  // วนลูปย้ายงานจนกว่าส่วนต่างระหว่างคนที่มีงานมากสุดกับน้อยสุด จะไม่เกิน 1 ชิ้น
  while (true) {
    // จัดเรียงรายชื่อ Messenger ตามจำนวนงานจาก "มาก" ไป "น้อย"
    const sortedIds = [...messengerIds].sort((a, b) => newColumns[b].length - newColumns[a].length)
    
    const maxId = sortedIds[0] // คนที่มีงานล้นมือ
    const minId = sortedIds[sortedIds.length - 1] // คนที่งานน้อย/ว่าง

    // ถ้าส่วนต่างระหว่างคนเยอะสุดกับคนน้อยสุด <= 1 แสดงว่าเท่ากัน (หรือหารไม่ลงตัวพอดี)
    if (newColumns[maxId].length - newColumns[minId].length <= 1) {
      break
    }

    // ดูดงานชิ้นสุดท้ายจากคนที่มีเยอะสุด ไปให้คนที่มีน้อยสุด
    const jobToMove = newColumns[maxId].pop()
    if (jobToMove) {
      newColumns[minId].push(jobToMove)
    }
  }

  return newColumns
}
