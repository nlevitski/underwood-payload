import type { Endpoint } from 'payload'
import type { ProductVariant } from '@/payload-types'

function priceRow({ sku, category, item, size, age, pot, price, isAvailable }: ProductVariant) {
  return {
    sku,
    category: typeof category === 'object' && category ? category.nameRu || category.name : '',
    plant: typeof item === 'object' && item ? item.nameRu || item.name : '',
    size: size && typeof size === 'object' ? size.label : '',
    age: age && typeof age === 'object' ? age.label : '',
    pot: typeof pot === 'object' && pot ? (pot.code === 'NONE' ? 'Без горшка' : pot.code) : '',
    price,
    available: isAvailable ? 'Да' : 'Нет',
  }
}

export const exportPrices: Endpoint = {
  path: '/export/prices',
  method: 'get',
  handler: async (req) => {
    if (req.user?.collection !== 'users') {
      return Response.json({ error: 'Требуется авторизация' }, { status: 401 })
    }

    const { docs } = await req.payload.find({
      collection: 'product-variants',
      req,
      user: req.user,
      overrideAccess: false,
      pagination: false,
      depth: 1,
      select: { Image: false },
      populate: {
        'product-items': { name: true, nameRu: true },
        'product-categories': { name: true, nameRu: true },
        'product-pots': { code: true },
        'product-ages': { label: true },
        'product-sizes': { label: true },
      },
    })

    const { default: ExcelJS } = await import('exceljs')
    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet('Прайс-лист', {
      views: [{ state: 'frozen', ySplit: 1 }],
    })
    sheet.columns = [
      { header: 'Категория', key: 'category', width: 26 },
      { header: 'Растение', key: 'plant', width: 34 },
      { header: 'Горшок', key: 'pot', width: 16 },
      { header: 'Размер', key: 'size', width: 18 },
      { header: 'Возраст', key: 'age', width: 18 },
      { header: 'Цена, BYN', key: 'price', width: 16, style: { numFmt: '#,##0.00' } },
      { header: 'В наличии', key: 'available', width: 16 },
      { header: 'Артикул', key: 'sku', width: 42 },
    ]
    const compare = new Intl.Collator('ru', { numeric: true }).compare
    sheet.addRows(
      docs
        .map(priceRow)
        .sort(
          (a, b) =>
            compare(a.category, b.category) ||
            compare(a.plant, b.plant) ||
            compare(a.sku ?? '', b.sku ?? ''),
        ),
    )
    sheet.autoFilter = 'A1:H' + sheet.rowCount
    const header = sheet.getRow(1)
    header.height = 24
    header.alignment = { vertical: 'middle' }
    for (const key of ['pot', 'size', 'age', 'price', 'available']) {
      sheet.getColumn(key).alignment = { horizontal: 'center', vertical: 'middle' }
    }
    header.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF205344' } }

    const date = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Minsk' })
    return new Response(new Uint8Array(await workbook.xlsx.writeBuffer()), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="underwood-prices-${date}.xlsx"`,
        'Cache-Control': 'private, no-store',
      },
    })
  },
}
