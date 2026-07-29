import { useState } from "react";
import { CoreWindow, CoreGroup, CoreVSep, CoreDate, CoreButton } from "../../components";
import useLazyFetch from "../../hooks/useLazyFetch/useLazyFetch";
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// Estilos para el componente VentasConsolidado.
const ventasConsolidadoStyles = {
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

const VentasConsolidado = () => {
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();

    // Datos del formulario.
    const [formData, setFormData] = useState({
        desde: '',
        hasta: '',
    });

    // Ejecuta el reporte.
    const makeReport = async () => {
        try {
            // 1. Llamada a la API
            const response = await fetchData("saintVentasConsolidado", formData);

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
            let accPrecio1 = 0;
            let accPrecio2 = 0;
            let accPrecio3 = 0;
            let accBs = 0;
            let accIvaBs = 0;
            let accIgtfBs = 0;
            let accBsIgtf = 0;
            let accUsd = 0;
            let accIvaUsd = 0;
            let accIgtfUsd = 0;
            let accUsdIgtf = 0;

            const arrAccPrecio1 = [];
            const arrAccPrecio2 = [];
            const arrAccPrecio3 = [];
            const arrAccBs = [];
            const arrAccIvaBs = [];
            const arrAccIgtfBs = [];
            const arrAccBsIgtf = [];
            const arrAccUsd = [];
            const arrAccIvaUsd = [];
            const arrAccIgtfUsd = [];
            const arrAccUsdIgtf = [];

            // Helper para formatear fecha de aaaa-mm-dd a dd-mm-aaaa
            const formatDate = (isoDate) => {
                if (!isoDate) return '';
                let d = isoDate;
                if (typeof d === 'object' && d.date) {
                    d = d.date;
                }
                const dateStr = String(d).split('T')[0].split(' ')[0];
                const parts = dateStr.split('-');
                return parts.length >= 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : dateStr;
            };

            // 3. Mapeo de datos congruente con el php viejo
            const tableRows = reportData.map(item => {
                const precio1 = parseFloat(item.precio1 || 0);
                const precio2 = parseFloat(item.precio2 || 0);
                const precio3 = parseFloat(item.precio3 || 0);
                const totalbs = parseFloat(item.totalbs || 0);
                const montoiva = parseFloat(item.montoiva || 0);
                const igtfbs = parseFloat(item.igtfbs || 0);
                const totalbsigtf = parseFloat(item.totalbsigtf || 0);
                
                let factor = parseFloat(item.factor || 0);
                if (factor <= 0) factor = 1;

                const totalusd = totalbs / factor;
                const ivausd = montoiva / factor;
                const igtfusd = igtfbs / factor;
                const totalusdigtf = (totalbsigtf / factor) + ivausd;

                accPrecio1 += precio1;
                accPrecio2 += precio2;
                accPrecio3 += precio3;
                accBs += totalbs;
                accIvaBs += montoiva;
                accIgtfBs += igtfbs;
                accBsIgtf += totalbsigtf;
                accUsd += totalusd;
                accIvaUsd += ivausd;
                accIgtfUsd += igtfusd;
                accUsdIgtf += totalusdigtf;

                arrAccPrecio1.push(accPrecio1);
                arrAccPrecio2.push(accPrecio2);
                arrAccPrecio3.push(accPrecio3);
                arrAccBs.push(accBs);
                arrAccIvaBs.push(accIvaBs);
                arrAccIgtfBs.push(accIgtfBs);
                arrAccBsIgtf.push(accBsIgtf);
                arrAccUsd.push(accUsd);
                arrAccIvaUsd.push(accIvaUsd);
                arrAccIgtfUsd.push(accIgtfUsd);
                arrAccUsdIgtf.push(accUsdIgtf);

                return [
                    formatDate(item.fecha),
                    precio1.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    precio2.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    precio3.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    totalbs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    montoiva.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    igtfbs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    totalbsigtf.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    totalusd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    ivausd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    igtfusd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    totalusdigtf.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    factor.toLocaleString('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 4 })
                ];
            });

            // 4. Generación de la tabla
            let maxDrawnRowIndex = -1;

            autoTable(doc, {
                startY: 24, // Espacio para el encabezado manual
                margin: { top: 24 }, // Mantiene el espacio en páginas siguientes
                head: [['FECHA', 'PRECIO 1', 'PRECIO 2', 'PRECIO 3', 'TOTAL BS.', 'IVA (Bs)', 'IGTF (Bs)', 'BS + IGTF', 'USD.', 'IVA (USD)', 'IGTF (USD)', 'USD+IVA+IGTF', 'TASA']],
                body: tableRows,
                theme: 'grid',
                styles: { fontSize: 7, cellPadding: 1 },
                headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: 'bold' },
                columnStyles: {
                    1: { halign: 'right' },
                    2: { halign: 'right' },
                    3: { halign: 'right' },
                    4: { halign: 'right' },
                    5: { halign: 'right' },
                    6: { halign: 'right' },
                    7: { halign: 'right' },
                    8: { halign: 'right' },
                    9: { halign: 'right' },
                    10: { halign: 'right' },
                    11: { halign: 'right' },
                    12: { halign: 'right' },
                },
                willDrawCell: (data) => {
                    if (data.section === 'body') {
                        if (data.row.index > maxDrawnRowIndex) {
                            maxDrawnRowIndex = data.row.index;
                        }
                    }
                    if (data.section === 'foot') {
                        if (maxDrawnRowIndex >= 0 && maxDrawnRowIndex < arrAccPrecio1.length) {
                            const isLastPage = maxDrawnRowIndex === arrAccPrecio1.length - 1;
                            
                            if (data.column.index === 0) {
                                data.cell.text = [isLastPage ? 'TOTAL GENERAL:' : 'HASTA ESTA PAG.'];
                            }
                            if (data.column.index === 1) data.cell.text = [arrAccPrecio1[maxDrawnRowIndex].toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })];
                            if (data.column.index === 2) data.cell.text = [arrAccPrecio2[maxDrawnRowIndex].toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })];
                            if (data.column.index === 3) data.cell.text = [arrAccPrecio3[maxDrawnRowIndex].toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })];
                            if (data.column.index === 4) data.cell.text = [arrAccBs[maxDrawnRowIndex].toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })];
                            if (data.column.index === 5) data.cell.text = [arrAccIvaBs[maxDrawnRowIndex].toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })];
                            if (data.column.index === 6) data.cell.text = [arrAccIgtfBs[maxDrawnRowIndex].toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })];
                            if (data.column.index === 7) data.cell.text = [arrAccBsIgtf[maxDrawnRowIndex].toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })];
                            if (data.column.index === 8) data.cell.text = [arrAccUsd[maxDrawnRowIndex].toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })];
                            if (data.column.index === 9) data.cell.text = [arrAccIvaUsd[maxDrawnRowIndex].toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })];
                            if (data.column.index === 10) data.cell.text = [arrAccIgtfUsd[maxDrawnRowIndex].toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })];
                            if (data.column.index === 11) data.cell.text = [arrAccUsdIgtf[maxDrawnRowIndex].toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })];
                            if (data.column.index === 12) data.cell.text = [''];
                        }
                    }
                },
                didDrawPage: (data) => {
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
                    doc.text('Consolidado de Ventas por Dia', 140, 14, { align: 'center' });

                    // Subtítulos de Filtros
                    doc.setFontSize(8);
                    doc.setFont(undefined, 'normal');
                    const desde = formData.desde ? formatDate(formData.desde) : 'TODOS';
                    const hasta = formData.hasta ? formatDate(formData.hasta) : 'TODOS';
                    doc.text(`Periodo Desde: ${desde} Hasta el: ${hasta}`, 140, 18, { align: 'center' });
                },
                // Pie de página con Totales (Inicializado, modificado dinámicamente)
                foot: [[
                    'HASTA ESTA PAG.',
                    accPrecio1.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    accPrecio2.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    accPrecio3.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    accBs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    accIvaBs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    accIgtfBs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    accBsIgtf.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    accUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    accIvaUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    accIgtfUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    accUsdIgtf.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    ''
                ]],
                footStyles: { fillColor: [220, 220, 220], textColor: [0, 0, 0], fontStyle: 'bold', halign: 'right' }
            });

            // 5. Salida del PDF
            window.open(doc.output('bloburl'), '_blank');

        } catch (error) {
            console.error("Error al generar el reporte:", error);
        }
    };

    return (
        <>
            <div style={ventasConsolidadoStyles.mainContainer}>
                <CoreWindow title="Consolidado de Ventas por Día">
                    <CoreGroup label="Período">
                        <div style={ventasConsolidadoStyles.controlContainer}>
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

                    <CoreVSep size={15} />

                    <div style={ventasConsolidadoStyles.buttonsContainer}>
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

export default VentasConsolidado;
