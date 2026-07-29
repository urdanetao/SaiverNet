
import { useState, useEffect } from "react";
import { CoreWindow, CoreGroup, CoreVSep, CoreDate, CoreToggle, CoreSuggest, CoreButton } from "../../components";
import useLazyFetch from "../../hooks/useLazyFetch/useLazyFetch";
import { ENTRY_MODE } from "../../util/constants";
import { FaRegFilePdf } from "react-icons/fa6";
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
    toggleContainer: {
        display: 'flex',
        alignItems: 'center',
        marginTop: '10px',
    },
};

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

const LibroInventario = () => {
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();

    const [formData, setFormData] = useState({
        desde: '',
        hasta: '',
    });
    const [pageBreakPorProducto, setPageBreakPorProducto] = useState('0');
    const [productosOptions, setProductosOptions] = useState([]);
    const [codprod, setCodprod] = useState('');

    useEffect(() => {
        (async () => {
            const response = await fetchData('saintProductosLoad', {});
            if (response?.status) {
                setProductosOptions(response.data);
            }
        })();
    }, []);

    const makeReport = async () => {
        if (!formData.desde || !formData.hasta) {
            alert("Debe seleccionar un período de fechas.");
            return;
        }

        try {
            const params = { ...formData, fecha: formData.desde, coditem: codprod };

            const response = await fetchData("saintSaldoAnteriorAll", params);
            if (!response?.status) return;

            const saldosAnteriores = {};
            for (const row of (response.data || [])) {
                saldosAnteriores[row.coditem] = parseFloat(row.cantidad || 0);
            }

            const responseMov = await fetchData("saintLibroInventarioESAll", params);
            if (!responseMov?.status) return;

            const movimientos = responseMov.data || [];
            if (movimientos.length === 0 && Object.keys(saldosAnteriores).length === 0) {
                alert("No hay datos de inventario para mostrar en este período.");
                return;
            }

            const doc = new jsPDF({
                orientation: 'landscape',
                unit: 'mm',
                format: 'letter'
            });

            const coditemsOrdenados = [...new Set(movimientos.map(m => m.coditem))].sort();
            const coditemsConSaldo = Object.keys(saldosAnteriores).filter(c => !coditemsOrdenados.includes(c)).sort();
            const todosCoditems = [...coditemsOrdenados, ...coditemsConSaldo];

            const buildProductRows = (coditem, saldosAnteriores, movimientos, saldoAcum) => {
                const rows = [];
                const saldoAnt = saldosAnteriores[coditem] || 0;
                const movs = movimientos.filter(m => m.coditem === coditem);
                const descripcion = movs.length > 0 ? movs[0].descripcion : '';

                rows.push([
                    { content: coditem, colSpan: 2, styles: { fontStyle: 'bold', fontSize: 8, fillColor: [240, 240, 240] } },
                    { content: descripcion.substring(0, 40), colSpan: 9, styles: { fontStyle: 'bold', fontSize: 8, fillColor: [240, 240, 240] } }
                ]);

                if (saldoAnt > 0) {
                    saldoAcum[coditem] = saldoAnt;
                    rows.push([
                        '', '', '', '', '', '', '', '', '', saldoAnt.toLocaleString('en-US', { minimumFractionDigits: 2 }), 'SALDO ANTERIOR'
                    ]);
                } else {
                    saldoAcum[coditem] = 0;
                }

                for (const mov of movs) {
                    const cant = parseFloat(mov.cantidad || 0);
                    let entradas = '';
                    let salidas = '';

                    if (mov.tipo === 'E') {
                        entradas = cant.toLocaleString('en-US', { minimumFractionDigits: 2 });
                        saldoAcum[coditem] += cant;
                    } else {
                        salidas = cant.toLocaleString('en-US', { minimumFractionDigits: 2 });
                        saldoAcum[coditem] -= cant;
                    }

                    rows.push([
                        mov.tipo === 'E' ? formatDate(mov.fechallegada) : '',
                        formatDate(mov.fecha),
                        mov.tipo === 'E' ? (mov.vehiculo || '') : '',
                        mov.tipo === 'E' ? (mov.arancel || '') : '',
                        mov.tipo === 'E' ? (parseFloat(mov.valorcif) * cant).toLocaleString('en-US', { minimumFractionDigits: 2 }) : '',
                        mov.tipo === 'E' ? (parseFloat(mov.impimport) * cant).toLocaleString('en-US', { minimumFractionDigits: 2 }) : '',
                        mov.tipo === 'E' ? (parseFloat(mov.tasaaduana) * cant).toLocaleString('en-US', { minimumFractionDigits: 2 }) : '',
                        entradas,
                        salidas,
                        saldoAcum[coditem].toLocaleString('en-US', { minimumFractionDigits: 2 }),
                        mov.observ || ''
                    ]);
                }

                return rows;
            };

            const tableHead = [[
                'FECHA LLEGADA', 'FECHA TRANS.', 'VEHICULO / DUA', 'ARANCEL',
                'CIF Bs.', 'IMP. IMPORT.', 'TASA ADUANA',
                'ENTRADAS', 'SALIDAS', 'SALDO', 'OBSERVACIONES'
            ]];

            const tableOptions = {
                margin: { top: 28, left: 12, right: 12 },
                theme: 'grid',
                styles: { fontSize: 6, cellPadding: 0.8 },
                headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: 'bold' },
                columnStyles: {
                    0: { cellWidth: 16 },
                    1: { cellWidth: 16 },
                    2: { cellWidth: 24 },
                    3: { cellWidth: 24 },
                    4: { cellWidth: 22, halign: 'right' },
                    5: { cellWidth: 22, halign: 'right' },
                    6: { cellWidth: 21, halign: 'right' },
                    7: { cellWidth: 20, halign: 'right' },
                    8: { cellWidth: 20, halign: 'right' },
                    9: { cellWidth: 20, halign: 'right' },
                    10: { cellWidth: 44 },
                },
                didDrawPage: (data) => {
                    doc.setFontSize(10);
                    doc.text('Almacenadora Saiver, C.A.', 10, 10);
                    doc.text('RIF: J-30677669-9', 10, 14);
                    doc.setFontSize(7);
                    doc.text(`Pagina: ${data.pageNumber}`, 260, 10, { align: 'right' });
                    doc.text(`Fecha de Emision: ${new Date().toLocaleDateString('es-VE')}`, 260, 14, { align: 'right' });

                    doc.setFontSize(12);
                    doc.setFont(undefined, 'bold');
                    doc.text('Libro de Inventario', 140, 12, { align: 'center' });

                    doc.setFontSize(8);
                    doc.setFont(undefined, 'normal');
                    doc.text(`Periodo Desde: ${formatDate(formData.desde)} Hasta: ${formatDate(formData.hasta)}`, 140, 17, { align: 'center' });
                },
            };

            if (pageBreakPorProducto === '1') {
                for (let i = 0; i < todosCoditems.length; i++) {
                    if (i > 0) doc.addPage();

                    const saldoAcum = {};
                    const productRows = buildProductRows(todosCoditems[i], saldosAnteriores, movimientos, saldoAcum);

                    autoTable(doc, {
                        ...tableOptions,
                        head: tableHead,
                        body: productRows,
                        startY: 28,
                    });
                }
            } else {
                const tableBody = [];
                const saldoAcumulado = {};

                for (const coditem of todosCoditems) {
                    const productRows = buildProductRows(coditem, saldosAnteriores, movimientos, saldoAcumulado);
                    if (tableBody.length > 0) {
                        tableBody.push([
                            { content: '', colSpan: 11, styles: { fillColor: [255, 255, 255] } }
                        ]);
                    }
                    tableBody.push(...productRows);
                }

                autoTable(doc, {
                    ...tableOptions,
                    head: tableHead,
                    body: tableBody,
                    startY: 28,
                });
            }

            window.open(doc.output('bloburl'), '_blank');

        } catch (error) {
            console.error("Error al generar el reporte:", error);
            alert("No fue posible generar el reporte en este momento.");
        }
    };

    return (
        <>
            <div style={styles.mainContainer}>
                <CoreWindow title="Libro de Inventario">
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

                    <CoreVSep size={20} />

                    <CoreGroup label="Producto (opcional)">
                        <div style={styles.controlContainer}>
                            <CoreSuggest
                                label="Código o descripción del producto"
                                value={codprod}
                                options={productosOptions}
                                fieldId="codprod"
                                displayField="descrip"
                                filterFields="descrip,codprod"
                                entryMode={ENTRY_MODE.UPPER}
                                onChange={(event) => setCodprod(event?.target?.value ?? '')}
                                onEnter={() => false}
                                ignoreFormState={true}
                                width={"100%"}
                            />
                        </div>

                        <CoreVSep size={15} />

                        <div style={styles.toggleContainer}>
                            <CoreToggle
                                label="Mostrar un producto por página"
                                value={pageBreakPorProducto}
                                onChange={(e) => setPageBreakPorProducto(e.target.value)}
                                ignoreFormState={true}
                            />
                        </div>
                    </CoreGroup>


                    <CoreVSep size={20} />

                    <div style={styles.buttonsContainer}>
                        <CoreButton label="Generar PDF" icon={<FaRegFilePdf />} onClick={makeReport} ignoreFormState={true} />
                    </div>
                </CoreWindow>
            </div>
            <BackdropLoader />
            <ErrorModal />
        </>
    );
};

export default LibroInventario;
