import { useState, useEffect, useRef } from "react";
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, LabelList, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";
import { CoreSelect, CoreNumber, CoreButton } from "../../components";
import useLazyFetch from "../../hooks/useLazyFetch/useLazyFetch";
import { FaPrint } from "react-icons/fa";
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

const MAX_ROTATION_ITEMS = 8;
const PIE_COLORS = ['#2563eb', '#14b8a6', '#f59e0b', '#ef4444', '#7c3aed', '#0ea5e9', '#22c55e', '#f97316', '#ec4899', '#6366f1'];
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const monthOptions = MESES.map((label, index) => ({ label, value: String(index) }));

const styles = {
    dashboardContainer: {
        padding: '20px',
        backgroundColor: '#f5f7fa',
        minHeight: '100vh',
        fontFamily: 'sans-serif',
    },
    header: {
        marginBottom: '25px',
        color: '#2c3e50',
        fontSize: '24px',
        fontWeight: 'bold',
    },
    grid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(2, 1fr)',
        gap: '25px',
    },
    card: {
        backgroundColor: '#ffffff',
        borderRadius: '12px',
        padding: '20px',
        boxShadow: '0 4px 6px rgba(0, 0, 0, 0.04)',
        display: 'flex',
        flexDirection: 'column',
    },
    cardTitle: {
        fontSize: '16px',
        fontWeight: '600',
        color: '#555',
        marginBottom: '20px',
    },
    chartWrapper: {
        width: '100%',
        height: '300px',
        minWidth: 0,
        minHeight: 0,
    },
    pieLayout: {
        display: 'flex',
        gap: '12px',
        width: '100%',
        height: '100%',
        alignItems: 'stretch',
    },
    pieCanvas: {
        flex: '0 0 55%',
        minWidth: 0,
        height: '100%',
        overflow: 'hidden',
    },
    pieLegend: {
        flex: '1',
        minWidth: '200px',
        maxHeight: '100%',
        overflowY: 'auto',
        paddingRight: '4px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
    },
    pieLegendItem: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        fontSize: '11px',
        color: '#4b5563',
        marginBottom: '6px',
        lineHeight: 1.3,
    },
    pieLegendSwatch: {
        width: '10px',
        height: '10px',
        borderRadius: '50%',
        flexShrink: 0,
    },
    placeholder: {
        width: '100%',
        height: '300px',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        color: '#aaa',
        fontSize: '14px',
        border: '2px dashed #eaeaea',
        borderRadius: '8px',
        backgroundColor: '#fafafa',
    }
};

const Dashboard = ({ _tabActive = true }) => {
    const { fetchData, ErrorModal } = useLazyFetch();
    const [ventasChartData, setVentasChartData] = useState([]);
    const [lineChartData, setLineChartData] = useState([]);
    const [rotacionData, setRotacionData] = useState([]);
    const [priceChartData, setPriceChartData] = useState([]);
    const gridRef = useRef(null);
    const card1Ref = useRef(null);
    const card2Ref = useRef(null);
    const card3Ref = useRef(null);
    const card4Ref = useRef(null);
    const barChartRef = useRef(null);
    const lineChartRef = useRef(null);
    const pieChartRef = useRef(null);
    const priceChartRef = useRef(null);
    const [gridWidth, setGridWidth] = useState(0);
    const [barChartSize, setBarChartSize] = useState({ width: 0, height: 0 });
    const [lineChartSize, setLineChartSize] = useState({ width: 0, height: 0 });
    const [pieChartSize, setPieChartSize] = useState({ width: 0, height: 0 });
    const [priceChartSize, setPriceChartSize] = useState({ width: 0, height: 0 });
    const [ventasMonth, setVentasMonth] = useState(new Date().getMonth());
    const [lineMonth, setLineMonth] = useState(new Date().getMonth());
    const [rotacionMonth, setRotacionMonth] = useState(new Date().getMonth());
    const [priceMonth, setPriceMonth] = useState(new Date().getMonth());

    const monthRange = (month) => {
        const year = new Date().getFullYear();
        const mes = month + 1;
        const desde = `${year}-${String(mes).padStart(2, '0')}-01`;
        const lastDay = new Date(year, month + 1, 0).getDate();
        const hasta = `${year}-${String(mes).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
        return { desde, hasta };
    };

    const loadConsolidado = async (month, setData) => {
        const { desde, hasta } = monthRange(month);

        try {
            const response = await fetchData("saintVentasConsolidado", { desde, hasta });
            
            if (response?.status && response?.data) {
                const parsedData = response.data.map(item => {
                    let factor = parseFloat(item.factor || 0);
                    if (factor <= 0) factor = 1;

                    const totalbs = parseFloat(item.totalbs || 0);
                    const montoiva = parseFloat(item.montoiva || 0);
                    const totalbsigtf = parseFloat(item.totalbsigtf || 0);
                    
                    const ivausd = montoiva / factor;
                    const totalusdigtf = (totalbsigtf / factor) + ivausd;

                    let d = item.fecha;
                    if (typeof d === 'object' && d.date) d = d.date;
                    const dateStr = String(d).split('T')[0].split(' ')[0];
                    const parts = dateStr.split('-');
                    const labelFecha = parts.length >= 3 ? parts[2] : dateStr;

                    return {
                        fecha: labelFecha,
                        totalUsd: parseFloat(totalusdigtf.toFixed(2)),
                        precio1: parseFloat((parseFloat(item.precio1 || 0) / factor).toFixed(2)),
                        precio2: parseFloat((parseFloat(item.precio2 || 0) / factor).toFixed(2)),
                        precio3: parseFloat((parseFloat(item.precio3 || 0) / factor).toFixed(2)),
                    };
                });
                setData(parsedData);
            }
        } catch (error) {
            console.error("Error cargando dashboard:", error);
        }
    };

    const loadCantidadData = async (month) => {
        const { desde, hasta } = monthRange(month);
        const formData = {
            desde,
            hasta,
            cantidad: MAX_ROTATION_ITEMS,
        };

        try {
            const response = await fetchData("saintMayorRotacion", formData);
            
            if (response?.status && response?.data) {
                // Tercer grafico.

                const parsedRotacion = response.data
                    .map((item) => {
                        const cantidad = parseFloat(item.cantidad_total || 0);
                        return {
                            name: `${item.coditem || ''} - ${item.descrip || ''}`.trim(),
                            coditem: item.coditem || '',
                            descrip: item.descrip || '',
                            value: Number.isFinite(cantidad) ? cantidad : 0,
                        };
                    })
                    .filter((item) => item.value > 0)
                    .slice(0, 10);

                setRotacionData(parsedRotacion);
            }
        } catch (error) {
            console.error("Error cargando dashboard:", error);
        }
    };

    const loadSalesByPrice = async (month) => {
        const year = new Date().getFullYear();
        const mes = month + 1;
        const desde = `${year}-${String(mes).padStart(2, '0')}-01`;
        const lastDay = new Date(year, month + 1, 0).getDate();
        const hasta = `${year}-${String(mes).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

        try {
            const response = await fetchData("saintVentasPorPeriodo", {
                desde, hasta, usuario: '0', precio: '0', moneda: 'USD'
            });

            if (!response?.status || !response.data) return;

            const totals = { 1: 0, 2: 0, 3: 0 };
            response.data.forEach(item => {
                const pvp = parseInt(item.tipopvp, 10);
                if (pvp >= 1 && pvp <= 3) {
                    const total = parseFloat(item.total) * (item.tipofac === 'B' ? -1 : 1);
                    totals[pvp] += total;
                }
            });

            const grandTotal = totals[1] + totals[2] + totals[3];
            const chartData = [1, 2, 3].map(pvp => ({
                name: `Precio ${pvp}`,
                total: totals[pvp],
                percentage: grandTotal > 0 ? Math.round((totals[pvp] / grandTotal) * 100) : 0
            }));

            setPriceChartData(chartData);
        } catch (error) {
            console.error("Error cargando ventas por precio:", error);
        }
    };

    const handlePrintReport = async () => {
        const charts = [
            { ref: card1Ref },
            { ref: card2Ref },
            { ref: card3Ref },
            { ref: card4Ref },
        ];

        try {
            const canvasPromises = charts.map(chart =>
                html2canvas(chart.ref.current, {
                    scale: 2,
                    useCORS: true,
                    backgroundColor: '#ffffff',
                })
            );

            const canvases = await Promise.all(canvasPromises);

            const doc = new jsPDF({
                orientation: 'landscape',
                unit: 'mm',
                format: 'letter',
            });

            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();

            // Header
            doc.setFontSize(14);
            doc.text('Almacenadora Saiver, C.A.', 10, 12);
            doc.setFontSize(8);
            doc.text('CARRETERA VIA LA RAYA, LOCAL SIN NUMERO', 10, 17);
            doc.text('RIF: J-30677669-9', 10, 22);
            doc.setFontSize(10);
            doc.setFont(undefined, 'bold');
            doc.text('Dashboard de Ventas', pageWidth / 2, 17, { align: 'center' });
            doc.setFont(undefined, 'normal');
            doc.setFontSize(8);
            doc.text(new Date().toLocaleDateString('es-VE'), pageWidth - 10, 12, { align: 'right' });

            const margin = 10;
            const headerH = 28;
            const usableWidth = pageWidth - margin * 2;
            const usableHeight = pageHeight - margin - headerH - 5;
            const cellW = usableWidth / 2;
            const cellH = usableHeight / 2;

            canvases.forEach((canvas, index) => {
                const col = index % 2;
                const row = Math.floor(index / 2);
                const x = margin + col * cellW;
                const y = headerH + row * cellH;

                const imgW = cellW - 4;
                const ratio = canvas.height / canvas.width;
                let imgH = imgW * ratio;
                if (imgH > cellH - 4) {
                    imgH = cellH - 4;
                }

                doc.addImage(canvas.toDataURL('image/png'), 'PNG', x + 2, y + 2, imgW, imgH);
            });

            window.open(doc.output('bloburl'), '_blank');
        } catch (error) {
            console.error("Error generando reporte del dashboard:", error);
        }
    };

    useEffect(() => { loadConsolidado(ventasMonth, setVentasChartData); }, [ventasMonth]);
    useEffect(() => { loadConsolidado(lineMonth, setLineChartData); }, [lineMonth]);
    useEffect(() => { loadCantidadData(rotacionMonth); }, [rotacionMonth]);
    useEffect(() => { loadSalesByPrice(priceMonth); }, [priceMonth]);

    useEffect(() => {
        const updateSize = (element, setSize) => {
            if (!element) return;
            const nextWidth = Math.max(0, element.clientWidth);
            const nextHeight = Math.max(0, element.clientHeight);
            setSize((previousSize) => {
                if (previousSize.width === nextWidth && previousSize.height === nextHeight) {
                    return previousSize;
                }

                return { width: nextWidth, height: nextHeight };
            });
        };

        const updateGridWidth = (element) => {
            if (!element) return;
            const nextWidth = Math.max(0, element.clientWidth);
            setGridWidth((previousWidth) => (previousWidth === nextWidth ? previousWidth : nextWidth));
        };

        updateGridWidth(gridRef.current);
        updateSize(barChartRef.current, setBarChartSize);
        updateSize(lineChartRef.current, setLineChartSize);
        updateSize(pieChartRef.current, setPieChartSize);
        updateSize(priceChartRef.current, setPriceChartSize);

        const observer = new ResizeObserver(() => {
            updateGridWidth(gridRef.current);
            updateSize(barChartRef.current, setBarChartSize);
            updateSize(lineChartRef.current, setLineChartSize);
            updateSize(pieChartRef.current, setPieChartSize);
            updateSize(priceChartRef.current, setPriceChartSize);
        });

        if (gridRef.current) observer.observe(gridRef.current);
        if (barChartRef.current) observer.observe(barChartRef.current);
        if (lineChartRef.current) observer.observe(lineChartRef.current);
        if (pieChartRef.current) observer.observe(pieChartRef.current);
        if (priceChartRef.current) observer.observe(priceChartRef.current);

        return () => observer.disconnect();
    }, []);

    // Tooltip personalizado para mejorar la presentación (formato $0.00)
    const renderTooltipFormatter = (value) => {
        return [`$${value.toLocaleString('en-US', { minimumFractionDigits: 2 })}`, ''];
    };

    const renderCantidadTooltip = ({ active, payload }) => {
        if (!active || !payload || payload.length === 0) return null;

        const row = payload[0].payload;
        const cantidad = Number(row?.value || 0).toLocaleString('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });

        return (
            <div
                style={{
                    backgroundColor: '#fff',
                    border: '1px solid #e5e7eb',
                    borderRadius: '8px',
                    padding: '8px 10px',
                    boxShadow: '0 4px 10px rgba(0, 0, 0, 0.08)',
                    maxWidth: '280px',
                }}
            >
                <div style={{ fontSize: '12px', color: '#111827', fontWeight: 600, marginBottom: '4px' }}>
                    {row?.descrip || 'Sin descripción'}
                </div>
                <div style={{ fontSize: '12px', color: '#4b5563' }}>
                    Cantidad: {cantidad}
                </div>
            </div>
        );
    };

    const currencyFormatter = (value) => `$${value.toLocaleString('en-US', { minimumFractionDigits: 2 })}`;

    const renderPriceTooltip = ({ active, payload }) => {
        if (!active || !payload || payload.length === 0) return null;
        const row = payload[0].payload;
        return (
            <div style={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px', padding: '8px 10px', boxShadow: '0 4px 10px rgba(0, 0, 0, 0.08)' }}>
                <div style={{ fontSize: '12px', color: '#111827', fontWeight: 600, marginBottom: '4px' }}>{row.name}</div>
                <div style={{ fontSize: '12px', color: '#4b5563' }}>
                    {currencyFormatter(row.total)} ({row.percentage}%)
                </div>
            </div>
        );
    };

    const PRICE_BAR_COLORS = [PIE_COLORS[0], PIE_COLORS[1], PIE_COLORS[2]];

    const singleColumnLayout = gridWidth > 0 && gridWidth < 1100;
    const pieOuterRadius = Math.max(70, Math.min(110, Math.floor(Math.min(pieChartSize.width, pieChartSize.height) * 0.45)));
    const pieInnerRadius = Math.max(25, Math.floor(pieOuterRadius * 0.37));
    const pieCenterX = Math.floor(pieChartSize.width * 0.30) + 40;

    return (
        <>
            <div style={styles.dashboardContainer}>
                {/* <div style={styles.header}>Dashboard de Ventas</div> */}
                
                <div
                    ref={gridRef}
                    style={{
                        ...styles.grid,
                        gridTemplateColumns: singleColumnLayout ? '1fr' : 'repeat(2, minmax(0, 1fr))'
                    }}
                >
                    {/* Gráfico 1: Total Ventas (USD) */}
                    <div ref={card1Ref} style={styles.card}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                            <div style={styles.cardTitle}>Total de Ventas (USD) - {MESES[ventasMonth]}</div>
                            <CoreSelect
                                label="Mes"
                                options={monthOptions}
                                value={String(ventasMonth)}
                                onChange={(e) => setVentasMonth(parseInt(e.target.value || String(new Date().getMonth()), 10))}
                                width={130}
                                ignoreFormState={true}
                            />
                        </div>
                        <div ref={barChartRef} style={styles.chartWrapper}>
                            {ventasChartData.length > 0 && barChartSize.width > 0 && barChartSize.height > 0 ? (
                                <BarChart width={barChartSize.width} height={barChartSize.height} data={ventasChartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eee" />
                                    <XAxis dataKey="fecha" tick={{ fontSize: 12, fill: '#666' }} axisLine={false} tickLine={false} />
                                    <YAxis tick={{ fontSize: 12, fill: '#666' }} axisLine={false} tickLine={false} tickFormatter={(val) => `$${val}`} />
                                    <Tooltip formatter={(value) => [`$${value}`, 'Total Ventas']} cursor={{ fill: '#f9f9f9' }} />
                                    <Bar dataKey="totalUsd" fill="#4ea8de" radius={[4, 4, 0, 0]} maxBarSize={20} isAnimationActive={false} />
                                </BarChart>
                            ) : (
                                <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: '#aaa', fontSize: '14px' }}>Cargando datos...</div>
                            )}
                        </div>
                    </div>

                    {/* Gráfico 2: Evolución de Precios (USD) */}
                    <div ref={card2Ref} style={styles.card}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                            <div style={styles.cardTitle}>Comportamiento de Precios 1, 2 y 3 (USD) - {MESES[lineMonth]}</div>
                            <CoreSelect
                                label="Mes"
                                options={monthOptions}
                                value={String(lineMonth)}
                                onChange={(e) => setLineMonth(parseInt(e.target.value || String(new Date().getMonth()), 10))}
                                width={130}
                                ignoreFormState={true}
                            />
                        </div>
                        <div ref={lineChartRef} style={styles.chartWrapper}>
                            {lineChartData.length > 0 && lineChartSize.width > 0 && lineChartSize.height > 0 ? (
                                <LineChart width={lineChartSize.width} height={lineChartSize.height} data={lineChartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eee" />
                                    <XAxis dataKey="fecha" tick={{ fontSize: 12, fill: '#666' }} axisLine={false} tickLine={false} />
                                    <YAxis tick={{ fontSize: 12, fill: '#666' }} axisLine={false} tickLine={false} tickFormatter={(val) => `$${val}`} />
                                    <Tooltip formatter={renderTooltipFormatter} />
                                    <Legend iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
                                    <Line type="monotone" connectNulls={true} isAnimationActive={false} dataKey="precio1" name="Precio 1" stroke="#4338ca" strokeWidth={3} dot={lineChartData.length <= 1} activeDot={{ r: 6 }} />
                                    <Line type="monotone" connectNulls={true} isAnimationActive={false} dataKey="precio2" name="Precio 2" stroke="#f59e0b" strokeWidth={3} dot={lineChartData.length <= 1} activeDot={{ r: 6 }} />
                                    <Line type="monotone" connectNulls={true} isAnimationActive={false} dataKey="precio3" name="Precio 3" stroke="#10b981" strokeWidth={3} dot={lineChartData.length <= 1} activeDot={{ r: 6 }} />
                                </LineChart>
                            ) : (
                                <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: '#aaa', fontSize: '14px' }}>Cargando datos...</div>
                            )}
                        </div>
                    </div>

                    {/* Gráfico 3: Mayor Rotación (Torta 3D) */}
                    <div ref={card3Ref} style={styles.card}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                            <div style={styles.cardTitle}>Productos con Mayor Rotación (Top {MAX_ROTATION_ITEMS}) - {MESES[rotacionMonth]}</div>
                            <CoreSelect
                                label="Mes"
                                options={monthOptions}
                                value={String(rotacionMonth)}
                                onChange={(e) => setRotacionMonth(parseInt(e.target.value || String(new Date().getMonth()), 10))}
                                width={130}
                                ignoreFormState={true}
                            />
                        </div>
                        <div style={styles.chartWrapper}>
                            <div style={styles.pieLayout}>
                                <div ref={pieChartRef} style={styles.pieCanvas}>
                                    {rotacionData.length > 0 && pieChartSize.width > 0 && pieChartSize.height > 0 ? (
                                        <PieChart width={pieChartSize.width} height={pieChartSize.height}>
                                            <Tooltip content={renderCantidadTooltip} />
                                            <Pie
                                                data={rotacionData}
                                                dataKey="value"
                                                nameKey="name"
                                                cx={pieCenterX}
                                                cy="50%"
                                                innerRadius={pieInnerRadius}
                                                outerRadius={pieOuterRadius}
                                                paddingAngle={2}
                                                stroke="#ffffff"
                                                strokeWidth={1}
                                                isAnimationActive={false}
                                            >
                                                {rotacionData.map((entry, index) => (
                                                    <Cell key={`main-${entry.coditem}-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                                                ))}
                                            </Pie>
                                        </PieChart>
                                    ) : (
                                        <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: '#aaa', fontSize: '14px' }}>Cargando datos...</div>
                                    )}
                                </div>
                                <div style={styles.pieLegend}>
                                    {rotacionData.map((row, index) => (
                                        <div key={`legend-row-${row.coditem}-${index}`} style={styles.pieLegendItem}>
                                            <span style={{ ...styles.pieLegendSwatch, backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }} />
                                            <span>{row.coditem} - {row.descrip} ({row.value.toFixed(2)})</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Gráfico 4: Ventas por Precio (USD) */}
                    <div ref={card4Ref} style={styles.card}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                            <div style={styles.cardTitle}>Ventas por Precio (USD) - {MESES[priceMonth]}</div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                                <CoreNumber
                                    label="Total USD"
                                    value={priceChartData.reduce((sum, item) => sum + item.total, 0)}
                                    disabled={true}
                                    width={150}
                                    ignoreFormState={true}
                                />
                                <CoreSelect
                                label="Mes"
                                options={monthOptions}
                                value={String(priceMonth)}
                                onChange={(e) => setPriceMonth(parseInt(e.target.value || String(new Date().getMonth()), 10))}
                                width={130}
                                ignoreFormState={true}
                            />
                            </div>
                        </div>
                        <div ref={priceChartRef} style={styles.chartWrapper}>
                            {priceChartData.length > 0 && priceChartSize.width > 0 && priceChartSize.height > 0 ? (
                                <BarChart width={priceChartSize.width} height={priceChartSize.height} data={priceChartData} margin={{ top: 20, right: 20, left: 0, bottom: 5 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eee" />
                                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#666' }} axisLine={false} tickLine={false} />
                                    <YAxis tick={{ fontSize: 12, fill: '#666' }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v}%`} domain={[0, 100]} />
                                    <Tooltip content={renderPriceTooltip} cursor={{ fill: '#f9f9f9' }} />
                                    <Bar dataKey="percentage" radius={[4, 4, 0, 0]} maxBarSize={100} isAnimationActive={false}>
                                        {priceChartData.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={PRICE_BAR_COLORS[index]} />
                                        ))}
                                        <LabelList dataKey="percentage" position="top" formatter={(v) => `${v}%`} style={{ fontSize: '12px', fontWeight: 'bold', fill: '#333' }} />
                                    </Bar>
                                </BarChart>
                            ) : (
                                <div style={{ display: 'flex', height: '100%', alignItems: 'center', justifyContent: 'center', color: '#aaa', fontSize: '14px' }}>Cargando datos...</div>
                            )}
                        </div>
                        {priceChartData.length > 0 && (
                            <div style={{ display: 'flex', justifyContent: 'space-around', marginTop: '10px', fontSize: '12px', color: '#4b5563' }}>
                                {priceChartData.map((item, index) => (
                                    <span key={item.name}>
                                        <span style={{ fontWeight: 600, color: PRICE_BAR_COLORS[index] }}>{item.name}:</span> {currencyFormatter(item.total)} ({item.percentage}%)
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
            
            {_tabActive && (
                <div style={{ position: 'fixed', bottom: '30px', left: '30px', zIndex: 9999 }}>
                    <CoreButton
                        icon={<FaPrint />}
                        label="Imprimir Dashboard"
                        onClick={handlePrintReport}
                        ignoreFormState={true}
                    />
                </div>
            )}
            <ErrorModal />
        </>
    );
}

export default Dashboard;
