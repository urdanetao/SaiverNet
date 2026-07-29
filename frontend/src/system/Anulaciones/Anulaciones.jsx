import { useState, useEffect } from "react";
import { CoreWindow, CoreGroup, CoreVSep, CoreDate, CoreSelect, CoreButton } from "../../components";
import useLazyFetch from "../../hooks/useLazyFetch/useLazyFetch";
import { useToast } from "../../hooks/Toast";
import { FaPrint } from "react-icons/fa";
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const anulacionesStyles = {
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

const Anulaciones = () => {
    const { showToast } = useToast();
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();

    const [formData, setFormData] = useState({
        desde: '',
        hasta: '',
        usuario: '0',
        precio: '0',
    });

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
        }
    }

    useEffect(() => {
        usuariosLoad();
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
            const response = await fetchData("saintAnulacionesPorPeriodo", formData);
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
                formatDate(item.fecha) || '',
                item.numerod || '',
                item.nomcli || '',
                item.desitem || '',
                item.otipo === 'A' ? 'SI' : 'NO',
                parseInt(item.cantidad || 0).toLocaleString('en-US'),
                parseFloat(item.precio || 0).toLocaleString('en-US', { minimumFractionDigits: 2 }),
                parseFloat(item.total || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })
            ]);

            let cantidadTotal = 0;
            let totalGeneral = 0;

            const arrayTotalesCantidad = [];
            const arrayTotalesMonto = [];

            data.forEach(item => {
                cantidadTotal += parseFloat(item.cantidad || 0) || 0;
                totalGeneral += parseFloat(item.total || 0) || 0;

                arrayTotalesCantidad.push(cantidadTotal);
                arrayTotalesMonto.push(totalGeneral);
            });

            autoTable(doc, {
                head: [['Fecha', 'Documento', 'Cliente', 'Descripción', 'Devolución', 'Cantidad', 'Precio', 'Total']],
                body: tableData,
                startY: 35,
                theme: 'striped',
                styles: { fontSize: 8, cellPadding: 2 },
                headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: 'bold' },
                columnStyles: {
                    5: { halign: 'right' },
                    6: { halign: 'right' },
                    7: { halign: 'right' }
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
                                data.cell.text = [arrayTotalesCantidad[maxDrawnRowIndex].toLocaleString('en-US')];
                            }
                            if (data.column.index === 7) {
                                data.cell.text = [arrayTotalesMonto[maxDrawnRowIndex].toLocaleString('en-US', { minimumFractionDigits: 2 })];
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
                    doc.text('Anulaciones por Periodo', 140, 14, { align: 'center' });

                    doc.setFontSize(8);
                    doc.setFont(undefined, 'normal');
                    const desde = formData.desde ? formatDate(formData.desde) : 'TODOS';
                    const hasta = formData.hasta ? formatDate(formData.hasta) : 'TODOS';
                    doc.text(`Periodo Desde: ${desde} Hasta el: ${hasta}`, 140, 18, { align: 'center' });

                    const userLabel = usuariosList.find(u => u.codigo === formData.usuario)?.nombre || 'TODOS';
                    const precioLabel = formData.precio === '0' ? 'TODOS LOS PRECIOS' : `SOLO PRECIO ${formData.precio}`;
                    doc.text(`Usuario: ${userLabel} / Tipo de Precio: ${precioLabel}`, 140, 22, { align: 'center' });
                },
                foot: [[
                    '', '', '', '', 'TOTAL (HASTA ESTA PAGINA):',
                    cantidadTotal.toLocaleString('en-US'),
                    '',
                    totalGeneral.toLocaleString('en-US', { minimumFractionDigits: 2 })
                ]],
                footStyles: { fillColor: [220, 220, 220], textColor: [0, 0, 0], fontStyle: 'bold', halign: 'right' }
            });

            const pdfDataUri = doc.output('datauristring');
            reportWindow.document.open();
            reportWindow.document.write(`<html><head><title>Anulaciones por Periodo</title><style>html,body{margin:0;height:100%;overflow:hidden;}</style></head><body><iframe width='100%' height='100%' src='${pdfDataUri}' frameborder='0'></iframe></body></html>`);
            reportWindow.document.close();

        } catch (error) {
            console.error("Error al generar el reporte:", error);
            showToast("No se pudo generar el reporte de Anulaciones.", "error");
            reportWindow.close();
        }
    };

    return (
        <>
            <div style={anulacionesStyles.mainContainer}>
                <CoreWindow title="Anulaciones por Periodo">
                    <CoreGroup label="Período">
                        <div style={anulacionesStyles.controlContainer}>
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
                        <div style={anulacionesStyles.controlContainer}>
                            <CoreSelect
                                label="Usuario"
                                options={usuariosList.map(usuario => ({ label: usuario.nombre, value: usuario.codigo }))}
                                value={formData.usuario}
                                onChange={(e) => setFormData({ ...formData, usuario: e.target.value })}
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
                                onChange={(e) => setFormData({ ...formData, precio: e.target.value })}
                                ignoreFormState={true}
                            />
                        </div>
                    </CoreGroup>

                    <CoreVSep size={20} />

                    <div style={anulacionesStyles.buttonsContainer}>
                        <CoreButton label="Imprimir" icon={<FaPrint />} onClick={handleImprimir} ignoreFormState />
                    </div>
                </CoreWindow>
            </div>
            <BackdropLoader />
            <ErrorModal />
        </>
    );
};

export default Anulaciones;
