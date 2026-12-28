import * as XLSX from "xlsx";

import type { CatalogPhoto } from "@/types";

const sheetNamespace = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const officeRelationships = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const packageRelationships = "http://schemas.openxmlformats.org/package/2006/relationships";
const richNamespace = "http://schemas.microsoft.com/office/spreadsheetml/2017/richdata";
const richRelPath = "xl/richData/richValueRel.xml";
const imageRelPath = "xl/richData/_rels/richValueRel.xml.rels";
const richValuePath = "xl/richData/rdrichvalue.xml";
const structurePath = "xl/richData/rdrichvaluestructure.xml";
const typesPath = "xl/richData/rdRichValueTypes.xml";
const metadataPath = "xl/metadata.xml";
const decoder = new TextDecoder();
const encoder = new TextEncoder();

type ZipEntry = { content?: Uint8Array };
type CatalogPackage = XLSX.WorkBook & { files?: Record<string, ZipEntry> };

function attribute(tag: string, name: string) {
  return new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(tag)?.[1];
}

function indexOf(value: string | undefined) {
  return value != null && /^\d+$/.test(value) ? Number(value) : -1;
}

// Follow the Excel value-metadata chain, rather than assuming imageN matches row N.
export function readCatalogPhotos(workbook: CatalogPackage, photoColumn: number) {
  const photos = new Map<number, CatalogPhoto>();
  if (photoColumn < 0 || !workbook.files) return photos;
  const files = workbook.files;
  const xml = (path: string) => decoder.decode(files[path]?.content);
  const workbookRels = [...xml("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\s[^>]+>/g)].map(
    ([tag]) => tag,
  );
  const sheetTag =
    [...xml("xl/workbook.xml").matchAll(/<sheet\s[^>]+>/g)].find(
      ([tag]) => attribute(tag, "name") === "Sabores",
    )?.[0] ?? "";
  const sheetId = attribute(sheetTag, "r:id");
  const sheetTarget = attribute(workbookRels.find((tag) => attribute(tag, "Id") === sheetId) ?? "", "Target");
  if (!sheetTarget || !/^\/?(?:xl\/)?worksheets\/sheet\d+\.xml$/.test(sheetTarget)) return photos;
  const sheetPath = sheetTarget.replace(/^\/?(?:xl\/)?/, "xl/");
  const metadata = xml(metadataPath);
  const valueMetadata = /<valueMetadata\b[^>]*>([\s\S]*?)<\/valueMetadata>/.exec(metadata)?.[1] ?? "";
  const futureMetadata =
    /<futureMetadata\b[^>]*name="XLRICHVALUE"[^>]*>([\s\S]*?)<\/futureMetadata>/.exec(metadata)?.[1] ?? "";
  const futureIndices = [...valueMetadata.matchAll(/<rc\s[^>]+>/g)].map(([tag]) =>
    indexOf(attribute(tag, "v")),
  );
  const richIndices = [...futureMetadata.matchAll(/<(?:\w+:)?rvb\s[^>]+>/g)].map(([tag]) =>
    indexOf(attribute(tag, "i")),
  );
  const structures = [...xml(structurePath).matchAll(/<s\s[^>]+>/g)].map(([tag]) => attribute(tag, "t"));
  const imageIndices = [...xml(richValuePath).matchAll(/(<rv\s[^>]*>)\s*<v>(\d+)<\/v>/g)].map(
    ([, tag, firstValue]) =>
      structures[indexOf(attribute(tag, "s"))] === "_localImage" ? indexOf(firstValue) : -1,
  );
  const relationshipIds = [...xml(richRelPath).matchAll(/<rel\s[^>]+>/g)].map(([tag]) =>
    attribute(tag, "r:id"),
  );
  const targets = new Map(
    [...xml(imageRelPath).matchAll(/<Relationship\s[^>]+>/g)].map(([tag]) => [
      attribute(tag, "Id"),
      attribute(tag, "Target"),
    ]),
  );
  const photoByTarget = new Map<string, CatalogPhoto>();
  const column = XLSX.utils.encode_col(photoColumn);
  for (const [cell] of xml(sheetPath).matchAll(/<c\s[^>]*\bvm="\d+"[^>]*>/g)) {
    const address = new RegExp(`^${column}(\\d+)$`).exec(attribute(cell, "r") ?? "");
    if (!address) continue;
    const valueIndex = indexOf(attribute(cell, "vm")) - 1;
    const relId = relationshipIds[imageIndices[richIndices[futureIndices[valueIndex]]]];
    const target = relId ? targets.get(relId) : undefined;
    const media = /^\.\.\/media\/([\w.-]+\.(jpeg|jpg|png))$/i.exec(target ?? "");
    if (!media) continue;
    const bytes = files[`xl/media/${media[1]}`]?.content;
    if (!bytes?.length) continue;
    const photo = photoByTarget.get(media[1]) ?? {
      bytes: new Uint8Array(bytes),
      extension: media[2].toLowerCase() === "png" ? "png" : "jpeg",
    };
    photoByTarget.set(media[1], photo);
    photos.set(Number(address[1]), photo);
  }
  return photos;
}

export function createOrderWorkbook(rows: string[][], rowPhotos: (CatalogPhoto | undefined)[]) {
  const photoColumn = rows[0].length;
  const sheet = XLSX.utils.aoa_to_sheet(rows.map((row, index) => [...row, index === 0 ? "FOTO" : ""]));
  // Excel can collapse columns declared without an explicit width.
  const widths = rows[0].map((header) => header.length + 3);
  for (const row of rows) {
    row.forEach((value, index) => {
      widths[index] = Math.max(widths[index], Math.min(80, value.length + 3));
    });
  }
  sheet["!cols"] = [...widths.map((wch) => ({ wch })), { wch: 17 }];
  sheet["!rows"] = [{}, ...rowPhotos.map((photo) => (photo ? { hpt: 67.5 } : {}))];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "Pedidos cruzados");
  const base = XLSX.write(workbook, { type: "array", bookType: "xlsx", compression: true }) as ArrayBuffer;
  const ids = new Map<CatalogPhoto, number>();
  const rowIds = rowPhotos.map((photo) => {
    if (!photo) return 0;
    const existing = ids.get(photo);
    if (existing) return existing;
    const id = ids.size + 1;
    ids.set(photo, id);
    return id;
  });
  if (!ids.size) return base;

  // Preserve native, self-contained Excel in-cell photos and package only orders' images.
  const zip = XLSX.CFB.read(new Uint8Array(base), { type: "array" });
  const read = (path: string) => {
    const entry = XLSX.CFB.find(zip, `/${path}`) as ZipEntry | null;
    if (!entry?.content) throw new Error(`No se encontró ${path} en el Excel de salida.`);
    return decoder.decode(entry.content);
  };
  // CFB needs a root-relative path to replace nested entries instead of duplicating them.
  const put = (path: string, value: string | Uint8Array) =>
    XLSX.CFB.utils.cfb_add(zip, `/${path}`, typeof value === "string" ? encoder.encode(value) : value);
  const sheetPath = "xl/worksheets/sheet1.xml";
  const column = XLSX.utils.encode_col(photoColumn);
  put(
    sheetPath,
    read(sheetPath).replace(new RegExp(`<c r="${column}(\\d+)"[^>]*>[\\s\\S]*?<\\/c>`, "g"), (cell, row) => {
      const id = rowIds[Number(row) - 2];
      return id ? `<c r="${column}${row}" t="e" vm="${id}"><v>#VALUE!</v></c>` : cell;
    }),
  );

  const richParts = [
    [richRelPath, "http://schemas.microsoft.com/office/2022/10/relationships/richValueRel", "richvaluerel"],
    [richValuePath, "http://schemas.microsoft.com/office/2017/06/relationships/rdRichValue", "rdrichvalue"],
    [
      structurePath,
      "http://schemas.microsoft.com/office/2017/06/relationships/rdRichValueStructure",
      "rdrichvaluestructure",
    ],
    [
      typesPath,
      "http://schemas.microsoft.com/office/2017/06/relationships/rdRichValueTypes",
      "rdrichvaluetypes",
    ],
  ];
  const workbookRels = "xl/_rels/workbook.xml.rels";
  put(
    workbookRels,
    read(workbookRels).replace(
      "</Relationships>",
      richParts
        .map(
          ([path, type], index) =>
            `<Relationship Id="rIdPhoto${index + 1}" Type="${type}" Target="${path.slice(3)}"/>`,
        )
        .join("") + "</Relationships>",
    ),
  );
  const contentTypes = "[Content_Types].xml";
  put(
    contentTypes,
    read(contentTypes).replace(
      "</Types>",
      richParts
        .map(
          ([path, , mime]) =>
            `<Override PartName="/${path}" ContentType="application/vnd.ms-excel.${mime}+xml"/>`,
        )
        .join("") + "</Types>",
    ),
  );

  const indices = Array.from({ length: ids.size }, (_, index) => index);
  const join = (map: (index: number) => string) => indices.map(map).join("");
  put(
    metadataPath,
    `<metadata xmlns="${sheetNamespace}" xmlns:xlrd="${richNamespace}"><metadataTypes count="1"><metadataType name="XLRICHVALUE" minSupportedVersion="120000" copy="1" pasteAll="1" pasteValues="1" merge="1" splitFirst="1" rowColShift="1" clearFormats="1" clearComments="1" assign="1" coerce="1"/></metadataTypes><futureMetadata name="XLRICHVALUE" count="${ids.size}">${join((i) => `<bk><extLst><ext uri="{3e2802c4-a4d2-4d8b-9148-e3be6c30e623}"><xlrd:rvb i="${i}"/></ext></extLst></bk>`)}</futureMetadata><valueMetadata count="${ids.size}">${join((i) => `<bk><rc t="1" v="${i}"/></bk>`)}</valueMetadata></metadata>`,
  );
  put(
    richValuePath,
    `<rvData xmlns="${richNamespace}" count="${ids.size}">${join((i) => `<rv s="0"><v>${i}</v><v>5</v><v>Foto del producto</v></rv>`)}</rvData>`,
  );
  put(
    structurePath,
    `<rvStructures xmlns="${richNamespace}" count="1"><s t="_localImage"><k n="_rvRel:LocalImageIdentifier" t="i"/><k n="CalcOrigin" t="i"/><k n="Text" t="s"/></s></rvStructures>`,
  );
  put(
    typesPath,
    `<rvTypesInfo xmlns="http://schemas.microsoft.com/office/spreadsheetml/2017/richdata2"><global><keyFlags><key name="_Self"><flag name="ExcludeFromFile" value="1"/><flag name="ExcludeFromCalcComparison" value="1"/></key></keyFlags></global></rvTypesInfo>`,
  );
  put(
    richRelPath,
    `<richValueRels xmlns="http://schemas.microsoft.com/office/spreadsheetml/2022/richvaluerel" xmlns:r="${officeRelationships}">${join((i) => `<rel r:id="rId${i + 1}"/>`)}</richValueRels>`,
  );
  const imageRelationships = [...ids].map(([photo, id]) => {
    const filename = `image${id}.${photo.extension}`;
    put(`xl/media/${filename}`, photo.bytes);
    return `<Relationship Id="rId${id}" Type="${officeRelationships}/image" Target="../media/${filename}"/>`;
  });
  put(
    imageRelPath,
    `<Relationships xmlns="${packageRelationships}">${imageRelationships.join("")}</Relationships>`,
  );
  return new Uint8Array(XLSX.CFB.write(zip, { type: "array", fileType: "zip", compression: true })).buffer;
}
