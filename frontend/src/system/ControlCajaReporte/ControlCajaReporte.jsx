import { useMemo, useState } from "react";
import { IoMdSearch, IoMdClose } from "react-icons/io";
import {
    CoreButton,
    CoreDate,
    CoreGroup,
    CoreModal,
    CoreSelect,
    CoreSuggest,
    CoreVSep,
    CoreWindow,
} from "../../components";
import useLazyFetch from "../../hooks/useLazyFetch/useLazyFetch";
import { useToast } from "../../hooks/Toast";
import { COLOR_MAP, ENTRY_MODE } from "../../util/constants";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

const styles = {
    filtersRow: {
        display: "flex",
        gap: "10px",
        alignItems: "flex-end",
    },
    actionsRow: {
        display: "flex",
        justifyContent: "flex-end",
        gap: "10px",
    },
    productRow: {
        display: "flex",
        gap: "10px",
        alignItems: "flex-end",
    },
};

const nroCajaOptions = [
    { value: "0", label: "TODAS" },
    { value: "1", label: "CAJA 1" },
    { value: "2", label: "CAJA 2" },
    { value: "3", label: "CAJA 3" },
];

const tipoPrecioOptions = [
    { value: "0", label: "TODOS" },
    { value: "1", label: "PRECIO 1" },
    { value: "2", label: "PRECIO 2" },
    { value: "3", label: "PRECIO 3" },
];

const createDefaultFilters = () => ({
    desde: "",
    hasta: "",
    nrocaja: "0",
    codtarj: "",
    tipoprecio: "0",
    codprod: "",
    descrip: "",
});

const getOptionFieldValue = (item, fieldName) => {
    if (!item || typeof item !== "object" || !fieldName) {
        return undefined;
    }

    if (Object.prototype.hasOwnProperty.call(item, fieldName)) {
        return item[fieldName];
    }

    const normalizedField = String(fieldName).toLowerCase();
    const matchedKey = Object.keys(item).find((key) => String(key).toLowerCase() === normalizedField);
    return matchedKey ? item[matchedKey] : undefined;
};

const ControlCajaReporte = ({
    open = false,
    onClose,
    codTarjOptions = [],
    productosOptions = [],
}) => {
    const { showToast } = useToast();
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();

    const [filters, setFilters] = useState(createDefaultFilters);

    // Opciones de medios de pago con opción "TODOS" al inicio.
    const codTarjOptionsWithAll = useMemo(() => {
        return [{ value: "", label: "TODOS" }, ...codTarjOptions];
    }, [codTarjOptions]);

    // Helper para formatear fecha de aaaa-mm-dd a dd-mm-aaaa.
    const formatDate = (isoDate) => {
        if (!isoDate) return "";
        const dateStr = String(isoDate).split("T")[0].split(" ")[0];
        const parts = dateStr.split("-");
        return parts.length >= 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : dateStr;
    };

    // Genera el reporte PDF.
    const makeReport = async () => {
        try {
            const response = await fetchData("controlCajaReporteData", {
                desde: filters.desde,
                hasta: filters.hasta,
                nrocaja: filters.nrocaja,
                codtarj: filters.codtarj,
                tipoprecio: filters.tipoprecio,
                codprod: filters.codprod,
            });

            if (!response?.status || !response.data) return;

            const reportData = response.data;

            if (reportData.length === 0) {
                showToast("No hay datos para mostrar con los filtros seleccionados.", "warning");
                return;
            }

            // Configuración del documento (Landscape, mm, Carta).
            const doc = new jsPDF({
                orientation: "landscape",
                unit: "mm",
                format: "letter",
            });

            // Mapeo de datos y cálculos (lógica del viejo pdf-control-caja-det.php).
            const tableRows = [];
            let totalMPTP = 0;
            let totalBSTP = 0;
            let totalRecTP = 0;
            let totalDifTP = 0;
            let totalMP = 0;
            let totalBS = 0;
            let totalRec = 0;
            let totalDif = 0;

            let currentMp = reportData[0].codtarj;
            let currentTp = reportData[0].tipoprecio;

            for (let i = 0; i < reportData.length; i++) {
                const item = reportData[i];

                // Precio segun tipo.
                let precio = 0;
                switch (item.tipoprecio) {
                    case "1":
                        precio = parseFloat(item.precio1) || 0;
                        break;
                    case "2":
                        precio = parseFloat(item.precio2) || 0;
                        break;
                    case "3":
                        precio = parseFloat(item.precio3) || 0;
                        break;
                }

                let precioTotal = precio * (parseInt(item.cantidad) || 0);

                // Conversion por tasa.
                const tasa = parseFloat(item.tasa) || 0;
                if (item.tipooper === "0") {
                    if (tasa > 0) {
                        precioTotal /= tasa;
                    }
                } else {
                    precioTotal *= tasa;
                }

                // Aplica IGTF.
                const tasaigtf = parseFloat(item.tasaigtf) || 0;
                if (tasaigtf > 0) {
                    precioTotal = precioTotal + Math.round(((precioTotal * tasaigtf) / 100) * 100) / 100;
                }

                const precioBs = precio * (parseInt(item.cantidad) || 0);
                const recibido = parseFloat(item.monto) || 0;
                const diferencia = recibido - precioTotal;

                // Acumula totales.
                totalMPTP += precioTotal;
                totalBSTP += precioBs;
                totalRecTP += recibido;
                totalDifTP += diferencia;

                totalMP += precioTotal;
                totalBS += precioBs;
                totalRec += recibido;
                totalDif += diferencia;

                tableRows.push([
                    formatDate(item.fecha),
                    item.codprod || "",
                    (item.descrip || "").substring(0, 30),
                    (parseInt(item.cantidad) || 0).toLocaleString("en-US"),
                    item.codtarj || "",
                    item.tipoprecio || "",
                    precio.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    tasa.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    precioTotal.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    precioBs.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    recibido.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    diferencia.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                ]);

                // Verifica si cambia el tipo de precio o el medio de pago.
                const nextItem = i + 1 < reportData.length ? reportData[i + 1] : null;

                if (!nextItem || currentTp !== nextItem.tipoprecio) {
                    // Fila de subtotal por tipo de precio.
                    tableRows.push([
                        "", "", "", "", "", "",
                        "", `TOTAL T. PRECIO ${currentTp}`,
                        totalMPTP.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                        totalBSTP.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                        totalRecTP.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                        totalDifTP.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    ]);

                    totalMPTP = 0;
                    totalBSTP = 0;
                    totalRecTP = 0;
                    totalDifTP = 0;

                    if (nextItem) {
                        currentTp = nextItem.tipoprecio;
                    }
                }

                if (!nextItem || currentMp !== nextItem.codtarj) {
                    // Fila de subtotal por medio de pago.
                    tableRows.push([
                        "", "", "", "", "", "",
                        "", `TOTAL M. PAGO ${currentMp}`,
                        totalMP.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                        totalBS.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                        totalRec.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                        totalDif.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    ]);

                    totalMP = 0;
                    totalBS = 0;
                    totalRec = 0;
                    totalDif = 0;

                    if (nextItem) {
                        currentMp = nextItem.codtarj;
                        currentTp = nextItem.tipoprecio;
                    }
                }
            }

            // Texto de filtros para el encabezado.
            const nrocajaLabel = filters.nrocaja === "0" ? "TODAS" : filters.nrocaja;
            const codtarjLabel = filters.codtarj === "" ? "TODOS" : filters.codtarj;
            const tipoprecioLabel =
                filters.tipoprecio === "0"
                    ? "TODOS LOS PRECIOS"
                    : `SOLO PRECIO ${filters.tipoprecio}`;
            const productoLabel =
                filters.codprod === ""
                    ? "TODOS LOS PRODUCTOS"
                    : `${filters.codprod} - ${filters.descrip}`;

            // Generación de la tabla.
            autoTable(doc, {
                startY: 38,
                margin: { top: 38 },
                head: [
                    [
                        "FECHA", "CODIGO", "DESCRIPCION", "CANT.",
                        "MEDIO", "T. P.", "PRECIO", "TASA",
                        "TOTAL MP", "TOTAL BS", "RECIBIDO", "DIFERENCIA",
                    ],
                ],
                body: tableRows,
                theme: "grid",
                styles: { fontSize: 6.5, cellPadding: 1 },
                headStyles: {
                    fillColor: [200, 200, 200],
                    textColor: [0, 0, 0],
                    fontStyle: "bold",
                },
                columnStyles: {
                    3: { halign: "right" },  // Cantidad
                    6: { halign: "right" },  // Precio
                    7: { halign: "right" },  // Tasa
                    8: { halign: "right" },  // Total MP
                    9: { halign: "right" },  // Total BS
                    10: { halign: "right" }, // Recibido
                    11: { halign: "right" }, // Diferencia
                },
                willDrawCell: (data) => {
                    // Resaltar filas de subtotales.
                    if (data.section === "body") {
                        const rowData = data.row.raw;
                        if (rowData && typeof rowData[7] === "string") {
                            if (rowData[7].startsWith("TOTAL T. PRECIO")) {
                                data.cell.styles.fontStyle = "bold";
                                data.cell.styles.fillColor = [235, 235, 235];
                            } else if (rowData[7].startsWith("TOTAL M. PAGO")) {
                                data.cell.styles.fontStyle = "bold";
                                data.cell.styles.fillColor = [220, 220, 220];
                            }
                        }
                    }
                },
                didDrawPage: (data) => {
                    // Encabezado de empresa (replicado en cada página).
                    doc.setFontSize(10);
                    doc.text("Almacenadora Saiver, C.A.", 10, 10);
                    doc.setFontSize(7);
                    doc.text(`Pagina: ${data.pageNumber}`, 260, 10, { align: "right" });

                    doc.text("CARRETERA VIA LA RAYA, LOCAL SIN NUMERO", 10, 14);
                    doc.text(
                        `Fecha de Emisión: ${new Date().toLocaleDateString("es-VE")}`,
                        260, 14, { align: "right" },
                    );

                    doc.text("RIF: J-30677669-9", 10, 18);

                    // Título central.
                    doc.setFontSize(12);
                    doc.setFont(undefined, "bold");
                    doc.text("Control de Caja", 140, 18, { align: "center" });

                    // Subtítulos de filtros.
                    doc.setFontSize(8);
                    doc.setFont(undefined, "normal");
                    const desde = filters.desde ? formatDate(filters.desde) : "TODOS";
                    const hasta = filters.hasta ? formatDate(filters.hasta) : "TODOS";
                    doc.text(
                        `Periodo Desde: ${desde} Hasta el: ${hasta}`,
                        140, 24, { align: "center" },
                    );

                    doc.text(
                        `No. Caja: ${nrocajaLabel} / Medio de Pago: ${codtarjLabel} / Tipo de Precio: ${tipoprecioLabel}`,
                        140, 28, { align: "center" },
                    );

                    doc.text(
                        `PRODUCTO: ${productoLabel}`,
                        140, 32, { align: "center" },
                    );
                },
            });

            // Abrir PDF en nueva pestaña.
            window.open(doc.output("bloburl"), "_blank");
        } catch (error) {
            console.error("Error al generar el reporte:", error);
            showToast("Error al generar el reporte.", "error");
        }
    };

    return (
        <>
            <CoreModal
                open={open}
                onClose={onClose}
                ariaLabel="Reporte de control de caja"
                contentStyle={{ overflow: "visible" }}
            >
                {({ closeModal }) => (
                    <CoreWindow title="Reporte Control de Caja" color={COLOR_MAP.info}>
                        <CoreGroup label="Período">
                            <div style={styles.filtersRow}>
                                <CoreDate
                                    label="Desde"
                                    value={filters.desde}
                                    onChange={(event) =>
                                        setFilters((previous) => ({
                                            ...previous,
                                            desde: event?.target?.value ?? "",
                                        }))
                                    }
                                    ignoreFormState={true}
                                />
                                <CoreDate
                                    label="Hasta"
                                    value={filters.hasta}
                                    onChange={(event) =>
                                        setFilters((previous) => ({
                                            ...previous,
                                            hasta: event?.target?.value ?? "",
                                        }))
                                    }
                                    ignoreFormState={true}
                                />
                            </div>
                        </CoreGroup>

                        <CoreVSep size={8} />

                        <CoreGroup label="No. Caja / Medio de Pago / Tipo Precio">
                            <div style={styles.filtersRow}>
                                <CoreSelect
                                    label="No. Caja"
                                    value={filters.nrocaja}
                                    onChange={(event) =>
                                        setFilters((previous) => ({
                                            ...previous,
                                            nrocaja: event?.target?.value ?? "0",
                                        }))
                                    }
                                    options={nroCajaOptions}
                                    ignoreFormState={true}
                                    width={"120px"}
                                />
                                <CoreSelect
                                    label="M. Pago"
                                    value={filters.codtarj}
                                    onChange={(event) =>
                                        setFilters((previous) => ({
                                            ...previous,
                                            codtarj: event?.target?.value ?? "",
                                        }))
                                    }
                                    options={codTarjOptionsWithAll}
                                    ignoreFormState={true}
                                    width={"120px"}
                                />
                                <CoreSelect
                                    label="T. Precio"
                                    value={filters.tipoprecio}
                                    onChange={(event) =>
                                        setFilters((previous) => ({
                                            ...previous,
                                            tipoprecio: event?.target?.value ?? "0",
                                        }))
                                    }
                                    options={tipoPrecioOptions}
                                    ignoreFormState={true}
                                    width={"120px"}
                                />
                            </div>
                        </CoreGroup>

                        <CoreVSep size={8} />

                        <CoreGroup label="Producto">
                            <div style={styles.productRow}>
                                <CoreSuggest
                                    label="Producto"
                                    value={filters.codprod}
                                    options={productosOptions}
                                    fieldId="codprod"
                                    displayField="descrip"
                                    filterFields="descrip,codprod,codbarra"
                                    entryMode={ENTRY_MODE.UPPER}
                                    onChange={(event) => {
                                        const nextCode = String(event?.target?.value ?? "");
                                        const selectedProduct = productosOptions.find((item) => {
                                            return String(getOptionFieldValue(item, "codprod") ?? "") === nextCode;
                                        });

                                        setFilters((previous) => ({
                                            ...previous,
                                            codprod: nextCode,
                                            descrip: String(getOptionFieldValue(selectedProduct, "descrip") ?? ""),
                                        }));
                                    }}
                                    ignoreFormState={true}
                                    width={"402px"}
                                />
                            </div>
                        </CoreGroup>

                        <CoreVSep size={12} />

                        <div style={styles.actionsRow}>
                            <CoreButton
                                label="Cerrar"
                                onClick={closeModal}
                                color={COLOR_MAP.info}
                                ignoreFormState={true}
                            />
                            <CoreButton
                                label="Imprimir"
                                onClick={makeReport}
                                color={COLOR_MAP.success}
                                ignoreFormState={true}
                            />
                        </div>
                    </CoreWindow>
                )}
            </CoreModal>
            <BackdropLoader />
            <ErrorModal />
        </>
    );
};

export default ControlCajaReporte;
