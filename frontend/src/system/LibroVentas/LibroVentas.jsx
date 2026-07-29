import { useState, useEffect } from "react";
import { CoreWindow, CoreGroup, CoreVSep, CoreSelect, CoreButton, CoreSuggest } from "../../components";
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
        alignItems: 'flex-end',
    },
};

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

const LibroVentas = () => {
    const { showToast } = useToast();
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();

    const [formData, setFormData] = useState({
        ano: new Date().getFullYear().toString(),
        mes: (new Date().getMonth() + 1).toString().padStart(2, '0'),
        codigo: '',
        descrip: '',
    });

    const [productosOptions, setProductosOptions] = useState([]);

    const productosLoad = async () => {
        try {
            const response = await fetchData("saintProductosLoad", {});
            if (!response?.status) {
                setProductosOptions([]);
                return;
            }
            setProductosOptions(response.data);
        } catch {
            setProductosOptions([]);
        }
    };

    useEffect(() => {
        productosLoad();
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
            const response = await fetchData("saintLibroVentas", formData);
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
                orientation: 'portrait',
                unit: 'mm',
                format: 'letter'
            });

            const tableData = data.map((item) => {
                const total = parseFloat(item.total || 0);
                const cantidad = parseFloat(item.cantidad || 0);

                return [
                    formatDate(item.fecha) || '',
                    item.codclie || '',
                    item.numero || '',
                    item.codprod || '',
                    item.descrip || '',
                    (Number.isFinite(total) ? total : 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    (Number.isFinite(cantidad) ? cantidad : 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 }),
                ];
            });

            let totalAcumulado = 0;
            let cantidadAcumulada = 0;

            data.forEach(item => {
                totalAcumulado += parseFloat(item.total || 0) || 0;
                cantidadAcumulada += parseFloat(item.cantidad || 0) || 0;
            });

            autoTable(doc, {
                head: [['Fecha', 'Cliente', 'Documento', 'Código', 'Descripción', 'Total', 'Cantidad']],
                body: tableData,
                startY: 35,
                theme: 'grid',
                styles: { fontSize: 8, cellPadding: 2 },
                headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: 'bold' },
                columnStyles: {
                    5: { halign: 'right' },
                    6: { halign: 'right' }
                },
                margin: { top: 35, left: 10, right: 10, bottom: 20 },
                didDrawPage: (data) => {
                    doc.setFontSize(10);
                    doc.text('Almacenadora Saiver, C.A.', 10, 10);
                    doc.setFontSize(7);
                    doc.text(`Pagina: ${data.pageNumber}`, 200, 10, { align: 'right' });

                    doc.text('CARRETERA VIA LA RAYA, LOCAL SIN NUMERO', 10, 14);
                    doc.text(`Fecha de Emisión: ${new Date().toLocaleDateString('es-VE')}`, 200, 14, { align: 'right' });

                    doc.text('RIF: J-30677669-9', 10, 18);

                    doc.setFontSize(12);
                    doc.setFont(undefined, 'bold');
                    doc.text('Libro de Ventas', 105, 14, { align: 'center' });

                    doc.setFontSize(8);
                    doc.setFont(undefined, 'normal');
                    
                    doc.text(`Año: ${formData.ano} - Mes: ${formData.mes}`, 105, 18, { align: 'center' });

                    const prodLabel = formData.codigo ? `Producto: ${formData.codigo} - ${formData.descrip}` : 'TODOS LOS PRODUCTOS';
                    doc.text(prodLabel, 105, 22, { align: 'center' });
                },
                foot: [[
                    '', '', '', '', 'TOTAL GENERAL:',
                    totalAcumulado.toLocaleString('en-US', { minimumFractionDigits: 2 }),
                    cantidadAcumulada.toLocaleString('en-US')
                ]],
                showFoot: 'lastPage',
                footStyles: { fillColor: [220, 220, 220], textColor: [0, 0, 0], fontStyle: 'bold', halign: 'right' }
            });

            const pdfDataUri = doc.output('datauristring');
            reportWindow.document.open();
            reportWindow.document.write(`<html><head><title>Libro de Ventas</title><style>html,body{margin:0;height:100%;overflow:hidden;}</style></head><body><iframe width='100%' height='100%' src='${pdfDataUri}' frameborder='0'></iframe></body></html>`);
            reportWindow.document.close();

        } catch (error) {
            console.error("Error al generar el reporte:", error);
            showToast("No se pudo generar el reporte de Libro de Ventas.", "error");
            reportWindow.close();
        }
    };

    const currentYear = new Date().getFullYear();
    const anosOptions = Array.from({ length: 10 }, (_, i) => ({ value: (currentYear - i).toString(), label: (currentYear - i).toString() }));
    const mesesOptions = [
        { value: "01", label: "Enero" },
        { value: "02", label: "Febrero" },
        { value: "03", label: "Marzo" },
        { value: "04", label: "Abril" },
        { value: "05", label: "Mayo" },
        { value: "06", label: "Junio" },
        { value: "07", label: "Julio" },
        { value: "08", label: "Agosto" },
        { value: "09", label: "Septiembre" },
        { value: "10", label: "Octubre" },
        { value: "11", label: "Noviembre" },
        { value: "12", label: "Diciembre" },
    ];

    return (
        <>
            <div style={styles.mainContainer}>
                <CoreWindow title="Libro de Ventas">
                    <CoreGroup label="Período">
                        <div style={styles.controlContainer}>
                            <CoreSelect
                                label="Año"
                                options={anosOptions}
                                value={formData.ano}
                                onChange={(e) => setFormData({ ...formData, ano: e.target.value })}
                                ignoreFormState={true}
                            />
                            <CoreSelect
                                label="Mes"
                                options={mesesOptions}
                                value={formData.mes}
                                onChange={(e) => setFormData({ ...formData, mes: e.target.value })}
                                ignoreFormState={true}
                            />
                        </div>
                    </CoreGroup>

                    <CoreVSep size={10} />

                    <CoreGroup label="Producto">
                        <div style={styles.controlContainer}>
                            <CoreSuggest
                                label="Producto"
                                options={productosOptions}
                                value={formData.codigo}
                                renderInput={(item) =>
                                    item ? `${getOptionFieldValue(item, "codprod")} - ${getOptionFieldValue(item, "descrip")}` : ""
                                }
                                renderOption={(item) =>
                                    `${getOptionFieldValue(item, "codprod")} - ${getOptionFieldValue(item, "descrip")}`
                                }
                                onSelect={(item) =>
                                    setFormData({
                                        ...formData,
                                        codigo: getOptionFieldValue(item, "codprod") || "",
                                        descrip: getOptionFieldValue(item, "descrip") || "",
                                    })
                                }
                                onClear={() =>
                                    setFormData({
                                        ...formData,
                                        codigo: "",
                                        descrip: "",
                                    })
                                }
                                width="400px"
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

export default LibroVentas;
