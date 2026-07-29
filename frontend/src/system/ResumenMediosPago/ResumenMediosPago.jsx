import { useState, useEffect } from "react";
import { CoreWindow, CoreGroup, CoreVSep, CoreDate, CoreSelect, CoreButton } from "../../components";
import useLazyFetch from "../../hooks/useLazyFetch/useLazyFetch";
import { useToast } from "../../hooks/Toast";
import { FaPrint } from "react-icons/fa";
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const styles = {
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

const ResumenMediosPago = () => {
    const { showToast } = useToast();
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();

    const [formData, setFormData] = useState({
        desde: '',
        hasta: '',
        codtarj: '',
    });

    const [mediosPagoList, setMediosPagoList] = useState([]);

    const mediosPagoLoad = async () => {
        try {
            const response = await fetchData("saintLoadMediosPago", {});
            if (!response?.status) {
                setMediosPagoList([]);
                return;
            }
            setMediosPagoList([{ codtarj: '', descrip: 'TODOS' }, ...response.data]);
        } catch {
            setMediosPagoList([]);
        }
    }

    useEffect(() => {
        mediosPagoLoad();
    }, []);

    const formatDate = (rawDate) => {
        if (!rawDate) return '';

        let value = rawDate;
        if (typeof value === 'object' && value.date) {
            value = value.date;
        }

        const dateStr = String(value).split('T')[0].split(' ')[0];
        const parts = dateStr.split('-');
        return parts.length >= 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : dateStr;
    };

    const handleImprimir = async () => {
        const reportWindow = window.open('', '_blank');
        if (!reportWindow) {
            showToast("El navegador bloqueó la ventana del reporte. Habilita los popups para este sitio.", "warning");
            return;
        }

        reportWindow.document.write("<html><head><title>Generando reporte...</title></head><body style='font-family:Arial,sans-serif;padding:16px;'>Generando reporte, por favor espere...</body></html>");

        try {
            const response = await fetchData("saintMediosPago", formData);
            if (!response?.status) {
                reportWindow.close();
                return;
            }

            const data = response.data || [];
            if (data.length === 0) {
                showToast("No hay datos para mostrar en este período.", "warning");
                reportWindow.close();
                return;
            }

            const doc = new jsPDF({
                orientation: 'landscape',
                unit: 'mm',
                format: 'letter'
            });

            const tableData = data.map((item) => [
                item.nrodoc || '',
                formatDate(item.fecha) || '',
                item.codtarj || '',
                item.descrip || '',
                item.tipooper || '',
                parseFloat(item.montobs || 0).toLocaleString('en-US', { minimumFractionDigits: 2 }),
                parseFloat(item.montobsigtf || 0).toLocaleString('en-US', { minimumFractionDigits: 2 }),
                parseFloat(item.tasa || 0).toLocaleString('en-US', { minimumFractionDigits: 2 }),
                parseFloat(item.montoexigtf || 0).toLocaleString('en-US', { minimumFractionDigits: 2 }),
                parseFloat(item.igtf || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })
            ]);

            let montobsTotal = 0;
            let montobsigtfTotal = 0;
            let montoexigtfTotal = 0;
            let igtfTotal = 0;

            const arrayTotalesMontobs = [];
            const arrayTotalesMontobsigtf = [];
            const arrayTotalesMontoexigtf = [];
            const arrayTotalesIgtf = [];

            data.forEach(item => {
                montobsTotal += parseFloat(item.montobs || 0) || 0;
                montobsigtfTotal += parseFloat(item.montobsigtf || 0) || 0;
                montoexigtfTotal += parseFloat(item.montoexigtf || 0) || 0;
                igtfTotal += parseFloat(item.igtf || 0) || 0;

                arrayTotalesMontobs.push(montobsTotal);
                arrayTotalesMontobsigtf.push(montobsigtfTotal);
                arrayTotalesMontoexigtf.push(montoexigtfTotal);
                arrayTotalesIgtf.push(igtfTotal);
            });

            autoTable(doc, {
                head: [['Documento', 'Fecha', 'Código', 'Medio de Pago', 'Tipo', 'Monto BS', 'Monto BS IGTF', 'Tasa', 'Monto MEX IGTF', 'IGTF']],
                body: tableData,
                startY: 35,
                theme: 'striped',
                styles: { fontSize: 8, cellPadding: 2 },
                headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: 'bold' },
                columnStyles: {
                    5: { halign: 'right' },
                    6: { halign: 'right' },
                    7: { halign: 'right' },
                    8: { halign: 'right' },
                    9: { halign: 'right' }
                },
                margin: { top: 35, left: 10, right: 10, bottom: 20 },
                willDrawCell: (data) => {
                    if (data.section === 'foot') {
                        const isLastPage = data.pageNumber === doc.internal.getNumberOfPages();
                        const maxDrawnRowIndex = data.table.body.length - 1;

                        if (maxDrawnRowIndex >= 0) {
                            if (data.column.index === 4) {
                                data.cell.text = [isLastPage ? 'TOTAL GENERAL:' : 'TOTAL (HASTA ESTA PAGINA):'];
                            }
                            if (data.column.index === 5) {
                                data.cell.text = [arrayTotalesMontobs[maxDrawnRowIndex].toLocaleString('en-US', { minimumFractionDigits: 2 })];
                            }
                            if (data.column.index === 6) {
                                data.cell.text = [arrayTotalesMontobsigtf[maxDrawnRowIndex].toLocaleString('en-US', { minimumFractionDigits: 2 })];
                            }
                            if (data.column.index === 8) {
                                data.cell.text = [arrayTotalesMontoexigtf[maxDrawnRowIndex].toLocaleString('en-US', { minimumFractionDigits: 2 })];
                            }
                            if (data.column.index === 9) {
                                data.cell.text = [arrayTotalesIgtf[maxDrawnRowIndex].toLocaleString('en-US', { minimumFractionDigits: 2 })];
                            }
                        }
                    }
                },
                didDrawPage: (data) => {
                    doc.setFontSize(10);
                    doc.text('Almacenadora Saiver, C.A.', 10, 10);
                    doc.setFontSize(7);
                    doc.text(`Pagina: ${data.pageNumber}`, 260, 10, { align: 'right' });

                    doc.text('CARRETERA VIA LA RAYA, LOCAL SIN NUMERO', 10, 14);
                    doc.text(`Fecha de Emisión: ${new Date().toLocaleDateString('es-VE')}`, 260, 14, { align: 'right' });

                    doc.text('RIF: J-30677669-9', 10, 18);

                    doc.setFontSize(12);
                    doc.setFont(undefined, 'bold');
                    doc.text('Resumen de Medios de Pago', 140, 14, { align: 'center' });

                    doc.setFontSize(8);
                    doc.setFont(undefined, 'normal');
                    const desde = formData.desde ? formatDate(formData.desde) : 'TODOS';
                    const hasta = formData.hasta ? formatDate(formData.hasta) : 'TODOS';
                    doc.text(`Periodo Desde: ${desde} Hasta el: ${hasta}`, 140, 18, { align: 'center' });

                    const medioLabel = mediosPagoList.find(m => m.codtarj === formData.codtarj)?.descrip || 'TODOS';
                    doc.text(`Medio de Pago: ${medioLabel}`, 140, 22, { align: 'center' });
                },
                foot: [[
                    '', '', '', '', 'TOTAL (HASTA ESTA PAGINA):',
                    montobsTotal.toLocaleString('en-US', { minimumFractionDigits: 2 }),
                    montobsigtfTotal.toLocaleString('en-US', { minimumFractionDigits: 2 }),
                    '',
                    montoexigtfTotal.toLocaleString('en-US', { minimumFractionDigits: 2 }),
                    igtfTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })
                ]],
                footStyles: { fillColor: [220, 220, 220], textColor: [0, 0, 0], fontStyle: 'bold', halign: 'right' }
            });

            const pdfDataUri = doc.output('datauristring');
            reportWindow.document.open();
            reportWindow.document.write(`<html><head><title>Resumen de Medios de Pago</title><style>html,body{margin:0;height:100%;overflow:hidden;}</style></head><body><iframe width='100%' height='100%' src='${pdfDataUri}' frameborder='0'></iframe></body></html>`);
            reportWindow.document.close();

        } catch (error) {
            console.error("Error al generar el reporte:", error);
            showToast("No se pudo generar el reporte de Resumen de Medios de Pago.", "error");
            reportWindow.close();
        }
    };

    return (
        <>
            <div style={styles.mainContainer}>
                <CoreWindow title="Resumen de Medios de Pago">
                    <CoreGroup label="Período">
                        <div style={styles.controlContainer}>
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

                    <CoreGroup label="Medios de Pago">
                        <div style={styles.controlContainer}>
                            <CoreSelect
                                label="Medio de Pago"
                                options={mediosPagoList.map(medio => ({ label: medio.descrip || medio.codtarj, value: medio.codtarj }))}
                                value={formData.codtarj}
                                onChange={(e) => setFormData({ ...formData, codtarj: e.target.value })}
                                ignoreFormState={true}
                            />
                        </div>
                    </CoreGroup>

                    <CoreVSep size={20} />

                    <div style={styles.buttonsContainer}>
                        <CoreButton label="Imprimir" icon={<FaPrint />} onClick={handleImprimir} ignoreFormState />
                    </div>
                </CoreWindow>
            </div>
            <BackdropLoader />
            <ErrorModal />
        </>
    );
};

export default ResumenMediosPago;
