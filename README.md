# Cruce Fácil

Herramienta interna para agregar a los pedidos el nombre actualizado de los productos vendidos en Falabella.

## Funcionamiento

- Al preparar el catálogo se combina el maestro histórico `data/falabella-productos.xlsx` con la hoja `Sabores` de `data/catalogo_sabores.xlsx`.
- El maestro utiliza `Columna1` como nombre final del producto y `Name` como respaldo cuando `Columna1` está vacía o contiene un error.
- El usuario solo carga el Excel de pedidos.
- Puede cruzar usando `SKU seller` o `ShopSku Falabella`.
- El Excel descargado contiene ocho columnas con la orden, el nombre y documento del cliente, ambos SKU, el nombre actualizado, el sabor consolidado y la foto disponible.
- El navegador descarga el índice de productos al abrir la página y solicita fotos para la vista previa y la exportación. Las fotos repetidas comparten la misma URL y se incrustan una sola vez en el Excel.
- Los datos de los pedidos se procesan en el navegador. El servidor recibe solicitudes de imágenes sin datos del cliente.

La aplicación no utiliza la API de Falabella ni una base de datos.

## Procesamiento en segundo plano

Un Web Worker por archivo lee las hojas, cruza los pedidos, descarga las fotos necesarias y genera el Excel. La interfaz recibe los encabezados, los totales y hasta ocho filas de vista previa. El archivo final se transfiere al navegador para descargarlo.

La barra muestra el avance por hojas, filas y fotos únicas. Al abrir el libro y al escribir el Excel se indica actividad sin estimar un porcentaje. Puedes cancelar en cualquier etapa. Si cancelas la lectura, vuelve a elegir el archivo. Si cancelas el cruce o la descarga, vuelve a pulsar el mismo botón y el nuevo Worker recuperará los datos desde el archivo seleccionado.

## Pruebas automatizadas

Con Node.js 22.13 o superior y las dependencias instaladas, ejecuta `npm test` desde la raíz. No hace falta iniciar la página.

Las pruebas de `tests/` generan pedidos ficticios en memoria. Cubren la lectura de XLSX, XLS y CSV, los maestros, el índice, el cruce por ambos SKU y la exportación con fotos. La prueba de integración lee los dos Excel de `data/` y necesita al menos tres imágenes diferentes en el catálogo. No modifica los libros.

Los maestros rechazan SKU incompatibles. En pedidos, el cruce aún usa la llave elegida aunque la otra identifique un producto distinto. La prueba de ese caso documenta el comportamiento actual.

Al subir el flujo de GitHub Actions, cada push y pull request ejecutará `npm test`. El flujo no publica la aplicación.

## Actualizar el catálogo

Reemplaza `data/catalogo_sabores.xlsx` con el mismo nombre y conserva las fotos dentro de las celdas de la columna `FOTO` en la hoja `Sabores`. Mantén las columnas SellerSku, ShopSku, Nombre, SABOR, Origen, Revisar y Motivo.

Los comandos `npm run dev` y `npm run build` preparan el índice y las imágenes antes de iniciar Next.js. Si ya tienes el servidor de desarrollo abierto, ejecuta `npm run catalog` y recarga la página. En Vercel usa `npm run build` como comando de compilación.

Incluye en Git los maestros de `data/` y el código. La carpeta generada `public/catalog/` se excluye de Git. El índice y las imágenes son públicos sin autenticación. Los Excel originales quedan fuera del directorio público.

Si necesitas actualizar el maestro histórico, reemplaza `data/falabella-productos.xlsx` por otro archivo con el mismo nombre y estas columnas:

- `SellerSku`
- `ShopSku`
- `Name`
- `Columna1`

Después confirma el cambio en Git y Vercel publicará la nueva versión.

## Desarrollo local

```bash
npm install
npm run dev
```

La página estará disponible en `http://localhost:3000`.
