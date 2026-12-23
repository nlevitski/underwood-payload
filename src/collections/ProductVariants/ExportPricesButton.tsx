import { Button } from '@payloadcms/ui'

export default function ExportPricesButton() {
  return (
    <Button el="anchor" url="/api/product-variants/export/prices" buttonStyle="secondary">
      Сформировать и скачать прайс-лист (.xlsx)
    </Button>
  )
}
