
import { useState, useEffect } from "react";
import { CoreWindow, CoreGroup, CoreDate, CoreText, CoreButton, CoreGrid, CoreVSep } from "../../components";
import useLazyFetch from "../../hooks/useLazyFetch/useLazyFetch";
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { FaRegFilePdf, FaMagnifyingGlass, FaXmark } from "react-icons/fa6";
import { COLOR_MAP } from "../../util/constants";

const styles = {
    mainContainer: {
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
    },
    controlContainer: {
        display: 'flex',
        gap: '10px',
        alignItems: 'flex-end',
    },
    buttonsContainer: {
        display: 'flex',
        justifyContent: 'flex-end',
        gap: '10px'
    }
};

const DuasFianzas = () => {
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();

    const [filters, setFilters] = useState({
        desde: '',
        hasta: '',
        numeroDua: '',
    });

    const [data, setData] = useState([]);

    const columns = [
        { fieldName: 'fecha', label: 'FECHA', width: '80px', type: 'date' },
        { fieldName: 'tipo', label: 'TIPO', width: '80px' },
        { fieldName: 'xtipo', label: 'XTIPO', hidden: true },
        { fieldName: 'numero', label: 'NUMERO', width: '80px' },
        { fieldName: 'descrip', label: 'DESCRIPCION', width: '310px' },
        { fieldName: 'dua', label: 'No. DUA', width: '80px' },
        { fieldName: 'fianza', label: 'MONTO FIANZA', type: 'number', decimals: 2, align: 'right', width: '120px' },
        { fieldName: 'facturado', label: 'FACTURADO', type: 'number', decimals: 2, align: 'right', width: '120px' },
        { fieldName: 'saldo', label: 'SALDO FIANZA', type: 'number', decimals: 2, align: 'right', width: '120px' },
    ];

    const loadData = async () => {
        try {
            const params = {
                desde: filters.desde,
                hasta: filters.hasta,
                numeroDua: filters.numeroDua
            };
            const response = await fetchData("invDuaFianzaLoad", params);
            if (response?.status) {
                setData(response.data || []);
            } else {
                setData([]);
            }
        } catch (error) {
            console.error("Error cargando DUAS:", error);
            setData([]);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const handleClearPeriodo = () => {
        setFilters({ ...filters, desde: '', hasta: '' });
    };

    const handleClearDua = () => {
        setFilters({ ...filters, numeroDua: '' });
    };

    const formatDate = (isoDate) => {
        if (!isoDate) return '';
        let d = isoDate;
        if (typeof d === 'object' && d.date) {
            d = d.date;
        }
        const dateStr = String(d).split('T')[0].split(' ')[0];
        const parts = dateStr.split('-');
        return parts.length >= 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : dateStr;
    };

    const handleExportarPDF = () => {
        if (data.length === 0) {
            alert("No hay datos para exportar.");
            return;
        }

        const doc = new jsPDF({
            orientation: 'landscape',
            unit: 'mm',
            format: 'letter'
        });

        const tableData = data.map((item) => [
            formatDate(item.fecha) || '',
            item.tipo?.trim() || '',
            item.numero || '',
            item.descrip || '',
            item.dua || '',
            parseFloat(item.fianza || 0).toLocaleString('en-US', { minimumFractionDigits: 2 }),
            parseFloat(item.facturado || 0).toLocaleString('en-US', { minimumFractionDigits: 2 }),
            parseFloat(item.saldo || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })
        ]);

        let totalFianza = 0;
        let totalFacturado = 0;
        let totalSaldo = 0;
        for (const item of data) {
            totalFianza += parseFloat(item.fianza || 0);
            totalFacturado += parseFloat(item.facturado || 0);
            totalSaldo += parseFloat(item.saldo || 0);
        }

        autoTable(doc, {
            head: [['FECHA', 'TIPO', 'NUMERO', 'DESCRIPCION', 'No. DUA', 'MONTO FIANZA', 'FACTURADO', 'SALDO FIANZA']],
            body: tableData,
            foot: [[
                '', '', '', '',
                'TOTALES',
                totalFianza.toLocaleString('en-US', { minimumFractionDigits: 2 }),
                totalFacturado.toLocaleString('en-US', { minimumFractionDigits: 2 }),
                totalSaldo.toLocaleString('en-US', { minimumFractionDigits: 2 }),
            ]],
            footStyles: { fillColor: [220, 220, 220], textColor: [0, 0, 0], fontStyle: 'bold' },
            margin: { top: 28, left: 12, right: 12 },
            theme: 'grid',
            styles: { fontSize: 7, cellPadding: 1.2 },
            headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0], fontStyle: 'bold' },
            columnStyles: {
                0: { cellWidth: 16 },
                1: { cellWidth: 18 },
                2: { cellWidth: 18 },
                3: { cellWidth: 80 },
                4: { cellWidth: 25 },
                5: { cellWidth: 30, halign: 'right' },
                6: { cellWidth: 30, halign: 'right' },
                7: { cellWidth: 30, halign: 'right' },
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
                doc.text('Consolidado de Fianzas', 140, 12, { align: 'center' });

                doc.setFontSize(8);
                doc.setFont(undefined, 'normal');
                const desde = filters.desde ? formatDate(filters.desde) : '';
                const hasta = filters.hasta ? formatDate(filters.hasta) : '';
                doc.text(`Periodo Desde: ${desde} Hasta: ${hasta}`, 140, 17, { align: 'center' });
            },
        });

        window.open(doc.output('bloburl'), '_blank');
    };

    return (
        <>
            <div style={styles.mainContainer}>
                <CoreWindow title="DUAS y Fianzas">
                    <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
                        <CoreGroup label="Filtro por periodo">
                            <div style={styles.controlContainer}>
                                <CoreDate
                                    label="Desde"
                                    value={filters.desde}
                                    onChange={(e) => setFilters({ ...filters, desde: e.target.value })}
                                />
                                <CoreDate
                                    label="Hasta"
                                    value={filters.hasta}
                                    onChange={(e) => setFilters({ ...filters, hasta: e.target.value })}
                                />
                                <CoreButton label="" icon={<FaMagnifyingGlass />} onClick={loadData} color={COLOR_MAP.info} ignoreFormState />
                                <CoreButton label="" icon={<FaXmark />} onClick={handleClearPeriodo} color={COLOR_MAP.error} ignoreFormState />
                            </div>
                        </CoreGroup>

                        <CoreGroup label="Filtro por Numero de DUA">
                            <div style={styles.controlContainer}>
                                <CoreText
                                    label="DUA No."
                                    value={filters.numeroDua}
                                    onChange={(e) => setFilters({ ...filters, numeroDua: e.target.value })}
                                    maxLength={15}
                                />
                                <CoreButton label="" icon={<FaMagnifyingGlass />} onClick={loadData} color={COLOR_MAP.info} ignoreFormState />
                                <CoreButton label="" icon={<FaXmark />} onClick={handleClearDua} color={COLOR_MAP.error} ignoreFormState />
                            </div>
                        </CoreGroup>
                    </div>

                    <CoreVSep size={20} />

                    <CoreGrid
                        label="Fianzas registradas en el sistema"
                        columns={columns}
                        data={data}
                        rowDisplayCount={10}
                    />

                    <CoreVSep size={20} />

                    <div style={styles.buttonsContainer}>
                        <CoreButton label="Exportar PDF" icon={<FaRegFilePdf />} onClick={handleExportarPDF} color={COLOR_MAP.success} ignoreFormState />
                    </div>
                </CoreWindow>
            </div>
            <BackdropLoader />
            <ErrorModal />
        </>
    );
};

export default DuasFianzas;
