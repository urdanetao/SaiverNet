
import { useState, useEffect } from "react";
import { CoreWindow, CoreGroup, CoreVSep, CoreDate, CoreSelect, CoreButton } from "../../components";
import useLazyFetch from "../../hooks/useLazyFetch/useLazyFetch";
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// Estilos para el componente VentasPeriodo.
const ventasPeriodoStyles = {
    mainContainer: {
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
    },
    buttonsContainer: {
        display: 'flex',
        justifyContent: 'flex-end',
    },
    controlContainer: {
        display: 'flex',
        gap: '20px',
    },
};

const VentasPeriodo = () => {
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();

    const monedaOptions = [
        { label: 'Bolivares', value: 'BS' },
        { label: 'Pesos Colombianos', value: 'COP' },
        { label: 'Dolares Americanos', value: 'USD' },
    ];

    // Datos del formulario.
    const [formData, setFormData] = useState({
        desde: '',
        hasta: '',
        usuario: '0',
        precio: '0',
        moneda: 'BS',
    });

    const monedaLabel = monedaOptions.find(m => m.value === formData.moneda)?.label || 'Bolivares';
    const monedaSymbol = formData.moneda === 'BS' ? 'Bs.' : formData.moneda;

    const [usuariosList, setUsuariosList] = useState([]);

    const usuariosLoad = async () => {
        try {
            const response = await fetchData("saintUsuariosLoad", {});
            if (!response?.status) {
                setUsuariosList([]);
                return;
            }
            setUsuariosList([{ codigo: '0', nombre: 'TODOS' }, ...response.data]);
        } catch {
            setUsuariosList([]);
            // El hook ya gestiona toast y modal de error.
        }
    }

    useEffect(() => {
        usuariosLoad();
    }, []);

    // Ejecuta el reporte.
    const makeReport = async () => {
        try {
            // 1. Llamada a la API con los filtros del formData
            const response = await fetchData("saintVentasPorPeriodo", formData);

            if (!response?.status || !response.data) return;

            const reportData = response.data;

            if (reportData.length === 0) {
                alert("No hay datos para mostrar en el período seleccionado.");
                return;
            }

            // 2. Configuración del documento (Landscape, mm, Carta)
            const doc = new jsPDF({
                orientation: 'landscape',
                unit: 'mm',
                format: 'letter'
            });

            // Acumuladores para el pie de página
            let cantidadTotal = 0;
            let montoTotal = 0;
            const arrayTotalesCantidad = [];
            const arrayTotalesMonto = [];

            // Helper para formatear fecha de aaaa-mm-dd a dd-mm-aaaa
            const formatDate = (isoDate) => {
                if (!isoDate) return '';
                // Si la fecha viene como objeto (ej. DateTime de PHP), extraer la propiedad date
                let d = isoDate;
                if (typeof d === 'object' && d.date) {
                    d = d.date;
                }
                // Asegurarnos de que sea un string y quitar cualquier parte de tiempo si la tiene
                const dateStr = String(d).split('T')[0].split(' ')[0];
                const parts = dateStr.split('-');
                return parts.length >= 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : dateStr;
            };

            // 3. Mapeo de datos (Lógica idéntica a tu PHP)
            const boldRowIndices = new Set();
            const rowsConTasaDelDia = new Set();
            const rowsSinTasa = new Set();

            const tableRows = reportData.map((item, index) => {
                // Lógica de devoluciones (Tipo 'B')
                const esDevolucion = item.tipofac === 'B';
                const cantidad = parseFloat(item.cantidad) * (esDevolucion ? -1 : 1);
                const total = parseFloat(item.total) * (esDevolucion ? -1 : 1);

                cantidadTotal += cantidad;
                montoTotal += total;

                arrayTotalesCantidad.push(cantidadTotal);
                arrayTotalesMonto.push(montoTotal);

                if (item._usaTasaFallback) {
                    boldRowIndices.add(index);
                    if (item._usaTasaFallback === 'sin_tasa') {
                        rowsSinTasa.add(index);
                    } else {
                        rowsConTasaDelDia.add(index);
                    }
                }

                return [
                    formatDate(item.fecha),
                    `${item.tipofac === 'A' ? 'FAC' : 'DEV'}${String(item.numero).padStart(7, '0')}`,
                    item.nomcli.substring(0, 25),
                    item.coditem,
                    item.desitem.substring(0, 34),
                    cantidad.toLocaleString('en-US', { minimumFractionDigits: 2 }),
                    parseFloat(item.precio).toLocaleString('en-US', { minimumFractionDigits: 2 }),
                    total.toLocaleString('en-US', { minimumFractionDigits: 2 }),
                    `PRECIO ${item.tipopvp}`
                ];
            });

            // 4. Generación de la tabla
            let maxDrawnRowIndex = -1;

            autoTable(doc, {
                startY: 30, // Espacio para el encabezado manual
                margin: { top: 30 }, // Mantiene el espacio en páginas siguientes
                head: [[{ content: 'FECHA' }, { content: 'NUMERO' }, { content: 'CLIENTE / No. Factura' }, { content: 'PRODUCTO' }, { content: 'DESCRIPCION' }, { content: 'CANTIDAD' }, { content: `PRECIO (${monedaSymbol})` }, { content: `TOTAL (${monedaSymbol})` }, { content: 'TIPO PRECIO' }]],
                body: tableRows,
                theme: 'grid',
                styles: { fontSize: 7, cellPadding: 1 },
                headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: 'bold' },
                columnStyles: {
                    5: { halign: 'right' }, // Cantidad
                    6: { halign: 'right' }, // Precio
                    7: { halign: 'right' }, // Total
                },
                willDrawCell: (data) => {
                    if (data.section === 'body') {
                        if (data.row.index > maxDrawnRowIndex) {
                            maxDrawnRowIndex = data.row.index;
                        }
                        if (boldRowIndices.has(data.row.index)) {
                            data.cell.styles.fontStyle = 'bold';
                        }
                    }
                    if (data.section === 'foot') {
                        if (maxDrawnRowIndex >= 0 && maxDrawnRowIndex < arrayTotalesCantidad.length) {
                            if (data.column.index === 4) {
                                const isLastPage = maxDrawnRowIndex === arrayTotalesCantidad.length - 1;
                                data.cell.text = [isLastPage ? `TOTAL GENERAL (${monedaSymbol}):` : `TOTAL (${monedaSymbol}):`];
                            }
                            if (data.column.index === 5) {
                                data.cell.text = [arrayTotalesCantidad[maxDrawnRowIndex].toLocaleString('en-US', { minimumFractionDigits: 2 })];
                            }
                            if (data.column.index === 7) {
                                data.cell.text = [arrayTotalesMonto[maxDrawnRowIndex].toLocaleString('en-US', { minimumFractionDigits: 2 })];
                            }
                        }
                    }
                },
                // Replicamos el encabezado de "Almacenadora Saiver" en cada página
                didDrawPage: (data) => {
                    const pageCount = doc.internal.getNumberOfPages();

                    // Texto de la empresa y RIF
                    doc.setFontSize(10);
                    doc.text('Almacenadora Saiver, C.A.', 10, 10);
                    doc.setFontSize(7);
                    doc.text(`Pagina: ${data.pageNumber}`, 260, 10, { align: 'right' });

                    doc.text('CARRETERA VIA LA RAYA, LOCAL SIN NUMERO', 10, 14);
                    doc.text(`Fecha de Emisión: ${new Date().toLocaleDateString('es-VE')}`, 260, 14, { align: 'right' });

                    doc.text('RIF: J-30677669-9', 10, 18);

                    // Título Central
                    doc.setFontSize(12);
                    doc.setFont(undefined, 'bold');
                    doc.text('Ventas por Periodo', 140, 14, { align: 'center' });

                    // Subtítulos de Filtros
                    doc.setFontSize(8);
                    doc.setFont(undefined, 'normal');
                    const desde = formData.desde ? formatDate(formData.desde) : 'TODOS';
                    const hasta = formData.hasta ? formatDate(formData.hasta) : 'TODOS';
                    doc.text(`Periodo Desde: ${desde} Hasta el: ${hasta}`, 140, 18, { align: 'center' });

                    // Texto de Usuario y Precio (Lógica switch de tu PHP)
                    const userLabel = usuariosList.find(u => u.codigo === formData.usuario)?.nombre || 'TODOS';
                    const precioLabel = formData.precio === '0' ? 'TODOS LOS PRECIOS' : `SOLO PRECIO ${formData.precio}`;
                    doc.text(`Usuario: ${userLabel} / Tipo de Precio: ${precioLabel}`, 140, 22, { align: 'center' });

                    doc.text(`Moneda: ${monedaLabel}`, 140, 26, { align: 'center' });
                },
                // Pie de página con Totales
                foot: [[
                    '', '', '', '', `TOTAL (${monedaSymbol}):`,
                    cantidadTotal.toLocaleString('en-US', { minimumFractionDigits: 2 }),
                    '',
                    montoTotal.toLocaleString('en-US', { minimumFractionDigits: 2 }),
                    ''
                ]],
                footStyles: { fillColor: [220, 220, 220], textColor: [0, 0, 0], fontStyle: 'bold', halign: 'right' }
            });

            // Footnotes for fallback rates
            const hasTasaDelDia = rowsConTasaDelDia.size > 0;
            const hasSinTasa = rowsSinTasa.size > 0;

            if (hasTasaDelDia || hasSinTasa) {
                let footY = doc.lastAutoTable.finalY + 8;
                const pageHeight = doc.internal.pageSize.height;
                if (footY > pageHeight - 20) {
                    doc.addPage();
                    footY = 28;
                }
                doc.setFontSize(7);
                doc.setFont(undefined, 'normal');
                if (hasTasaDelDia) {
                    doc.text('* Filas en negrita utilizan la tasa del dia porque no tienen tasa registrada para su fecha de emision.', 10, footY);
                    footY += 5;
                }
                if (hasSinTasa) {
                    doc.text('** Filas con monto cero (0) no tienen tasa de cambio registrada para la fecha y moneda seleccionada.', 10, footY);
                }
            }

            // 5. Salida del PDF
            window.open(doc.output('bloburl'), '_blank');

        } catch (error) {
            console.error("Error al generar el reporte:", error);
        }
    };

    return (
        <>
            <div style={ventasPeriodoStyles.mainContainer}>
                <CoreWindow title="Ventas por Periodo">
                    <CoreGroup label="Período">
                        <div style={ventasPeriodoStyles.controlContainer}>
                            <CoreDate
                                label="Desde"
                                value={formData.desde}
                                onChange={(e) => setFormData({ ...formData, desde: e.target.value })}
                                ignoreFormState={true}
                            />
                            <CoreDate
                                label="Hasta"
                                value={formData.hasta}
                                onChange={(e) => setFormData({ ...formData, hasta: e.target.value })}
                                ignoreFormState={true}
                            />
                        </div>
                    </CoreGroup>

                    <CoreVSep size={10} />

                    <CoreGroup label="Usuario y Precio">
                        <div style={ventasPeriodoStyles.controlContainer}>
                            <CoreSelect
                                label="Usuario"
                                options={usuariosList.map(usuario => ({ label: usuario.nombre, value: usuario.codigo }))}
                                value={formData.usuario}
                                onChange={(e) => setFormData({ ...formData, usuario: e.target.value || '0' })}
                                width={180}
                                ignoreFormState={true}
                            />
                            <CoreSelect
                                label="Precio"
                                options={[
                                    { label: "TODOS", value: "0" },
                                    { label: "PRECIO 1", value: "1" },
                                    { label: "PRECIO 2", value: "2" },
                                    { label: "PRECIO 3", value: "3" },
                                ]}
                                value={formData.precio}
                                onChange={(e) => setFormData({ ...formData, precio: e.target.value || '0' })}
                                width={140}
                                ignoreFormState={true}
                            />
                        </div>
                    </CoreGroup>

                    <CoreVSep size={15} />

                    <CoreGroup label="Moneda">
                        <CoreSelect
                            label="Moneda"
                            options={monedaOptions}
                            value={formData.moneda}
                            onChange={(e) => setFormData({ ...formData, moneda: e.target.value || 'BS' })}
                            width={200}
                            ignoreFormState={true}
                        />
                    </CoreGroup>

                    <CoreVSep size={15} />

                    <div style={ventasPeriodoStyles.buttonsContainer}>
                        <CoreButton
                            label="Generar Reporte"
                            onClick={makeReport}
                            ignoreFormState={true}
                        />
                    </div>
                </CoreWindow>
            </div>
            <BackdropLoader />
            <ErrorModal />
        </>
    )
}

export default VentasPeriodo;
