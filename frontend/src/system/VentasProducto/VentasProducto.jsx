
import { useState, useEffect } from "react";
import { ENTRY_MODE } from "../../util/constants";
import { CoreWindow, CoreGroup, CoreVSep, CoreDate, CoreSelect, CoreSuggest, CoreButton } from "../../components";
import useLazyFetch from "../../hooks/useLazyFetch/useLazyFetch";
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// Estilos.
const ventasProductoStyles = {
    mainWindowContainer: {
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
    },
    controlsStyle: {
        display: 'flex',
        justifyContent: 'flex-start',
        gap: '20px',
    },
    buttonsContainer: {
        display: 'flex',
        justifyContent: 'flex-end',
    },
};

const VentasProducto = () => {
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();

    // Datos del formulario.
    const [formData, setFormData] = useState({
        desde: '',
        hasta: '',
        precio: '0',
        codprod: '',
    });

    // Lista de productos para el suggest.
    const [productosOptions, setProductosOptions] = useState([]);

    // Funcion para cargar los productos.
    const productosLoad = async () => {
        try {
            const response = await fetchData("saintProductosLoad", {});
            if (!response?.status) {
                setFormData({ ...formData, codprod: "" });
                return;
            }
            setProductosOptions(response.data);
        } catch {
            setProductosOptions([]);
            // El hook ya gestiona toast y modal de error.
        }
    }

    // Efecto para cargar los productos.
    useEffect(() => {
        productosLoad();
    }, []);

    const makeReport = async () => {
        try {
            const response = await fetchData("saintVentasProducto", formData);

            if (!response?.status || !response.data) return;

            const reportData = response.data;

            if (reportData.length === 0) {
                alert("No hay datos para mostrar en el período seleccionado.");
                return;
            }

            const doc = new jsPDF({
                orientation: 'portrait',
                unit: 'mm',
                format: 'letter'
            });

            // Acumuladores
            let accCantidad = 0;
            let accPrecio = 0;
            let accTotal = 0;
            let accTotalUsd = 0;

            const arrAccCantidad = [];
            const arrAccPrecio = [];
            const arrAccTotal = [];
            const arrAccTotalUsd = [];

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

            const tableRows = reportData.map(item => {
                const cantidad = parseFloat(item.cantidad || 0);
                const precio = parseFloat(item.precio || 0);
                const total = parseFloat(item.total || 0);
                const totalusd = parseFloat(item.totalusd || 0);

                accCantidad += cantidad;
                accPrecio += precio;
                accTotal += total;
                accTotalUsd += totalusd;

                arrAccCantidad.push(accCantidad);
                arrAccPrecio.push(accPrecio);
                arrAccTotal.push(accTotal);
                arrAccTotalUsd.push(accTotalUsd);

                return [
                    item.coditem || '',
                    item.desitem || '',
                    cantidad.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    precio.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    item.tipopvp || '',
                    totalusd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                ];
            });

            let maxDrawnRowIndex = -1;

            autoTable(doc, {
                startY: 24,
                margin: { top: 24 },
                head: [['COD. ITEM', 'DESCRIPCIÓN', 'CANTIDAD', 'PRECIO', 'TOTAL', 'TIPO PVP', 'TOTAL USD']],
                body: tableRows,
                theme: 'grid',
                styles: { fontSize: 8, cellPadding: 1 },
                headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: 'bold' },
                columnStyles: {
                    2: { halign: 'right' },
                    3: { halign: 'right' },
                    4: { halign: 'right' },
                    5: { halign: 'center' },
                    6: { halign: 'right' },
                },
                willDrawCell: (data) => {
                    if (data.section === 'body') {
                        if (data.row.index > maxDrawnRowIndex) {
                            maxDrawnRowIndex = data.row.index;
                        }
                    }
                    if (data.section === 'foot') {
                        if (maxDrawnRowIndex >= 0 && maxDrawnRowIndex < arrAccCantidad.length) {
                            const isLastPage = maxDrawnRowIndex === arrAccCantidad.length - 1;
                            
                            if (data.column.index === 0) data.cell.text = [''];
                            if (data.column.index === 1) data.cell.text = [isLastPage ? 'TOTAL GENERAL:' : 'HASTA ESTA PAG.'];
                            if (data.column.index === 2) data.cell.text = [arrAccCantidad[maxDrawnRowIndex].toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })];
                            if (data.column.index === 3) data.cell.text = [''];
                            if (data.column.index === 4) data.cell.text = [arrAccTotal[maxDrawnRowIndex].toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })];
                            if (data.column.index === 5) data.cell.text = [''];
                            if (data.column.index === 6) data.cell.text = [arrAccTotalUsd[maxDrawnRowIndex].toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })];
                        }
                    }
                },
                didDrawPage: (data) => {
                    // Texto de la empresa y RIF
                    doc.setFontSize(10);
                    doc.text('Almacenadora Saiver, C.A.', 10, 10);
                    doc.setFontSize(7);
                    doc.text(`Pagina: ${data.pageNumber}`, 200, 10, { align: 'right' }); // 200 is close to portrait max width

                    doc.text('CARRETERA VIA LA RAYA, LOCAL SIN NUMERO', 10, 14);
                    doc.text(`Fecha de Emisión: ${new Date().toLocaleDateString('es-VE')}`, 200, 14, { align: 'right' });

                    doc.text('RIF: J-30677669-9', 10, 18);

                    // Título Central
                    doc.setFontSize(12);
                    doc.setFont(undefined, 'bold');
                    doc.text('Ventas por Producto', doc.internal.pageSize.width / 2, 14, { align: 'center' });

                    // Subtítulos de Filtros
                    doc.setFontSize(8);
                    doc.setFont(undefined, 'normal');
                    const desde = formData.desde ? formatDate(formData.desde) : 'TODOS';
                    const hasta = formData.hasta ? formatDate(formData.hasta) : 'TODOS';
                    doc.text(`Periodo Desde: ${desde} Hasta el: ${hasta}`, doc.internal.pageSize.width / 2, 18, { align: 'center' });
                },
                // Pie de página con Totales (Inicializado, modificado dinámicamente)
                foot: [[
                    '',
                    'HASTA ESTA PAG.',
                    accCantidad.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    '',
                    accTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
                    '',
                    accTotalUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                ]],
                footStyles: { fillColor: [220, 220, 220], textColor: [0, 0, 0], fontStyle: 'bold', halign: 'right' }
            });

            const pdfDataUri = doc.output('datauristring');
            const pdfWindow = window.open();
            pdfWindow.document.write(`<iframe width='100%' height='100%' src='${pdfDataUri}'></iframe>`);
        } catch (error) {
            console.error("Error al generar el reporte:", error);
        }
    };

    return (
        <>
            <div style={ventasProductoStyles.mainWindowContainer}>
                <CoreWindow title="Ventas por Producto">
                    <CoreGroup label="Periodo">
                        <div style={ventasProductoStyles.controlsStyle}>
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
                            <CoreSelect
                                label="Tipo de Precio"
                                value={formData.precio}
                                onChange={(e) => setFormData({ ...formData, precio: e.target.value })}
                                options={[
                                    { value: '0', label: 'Todos' },
                                    { value: '1', label: 'Precio 1' },
                                    { value: '2', label: 'Precio 2' },
                                    { value: '3', label: 'Precio 3' },
                                ]}
                                ignoreFormState={true}
                                showClearButton={false}
                                width={120}
                            />
                        </div>
                    </CoreGroup>

                    <CoreVSep size={15} />

                    <CoreGroup label="Producto">
                        <CoreSuggest
                            label="Producto"
                            value={formData.codprod}
                            onChange={(event) => setFormData({ ...formData, codprod: event?.target?.value ?? "" })}
                            options={productosOptions}
                            fieldId="codprod"
                            displayField="descrip"
                            filterFields="descrip,codprod,codbarra"
                            entryMode={ENTRY_MODE.UPPER}
                            options={productosOptions}
                            ignoreFormState={true}
                            width={'100%'}
                        />
                    </CoreGroup>

                    <CoreVSep size={15} />

                    <div style={ventasProductoStyles.buttonsContainer}>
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
    );
}

export default VentasProducto;
