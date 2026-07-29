
import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { TbListDetails } from "react-icons/tb";
import { CgInsertAfterR } from "react-icons/cg";
import { FaRegFilePdf } from "react-icons/fa6";
import { BiX } from "react-icons/bi";
import { FaList } from "react-icons/fa";
import { FaUniversity } from "react-icons/fa";
import { FaUsers } from "react-icons/fa";
import { FaRegCreditCard } from "react-icons/fa6";
import { FaLock, FaLockOpen, FaRegFile } from "react-icons/fa";
import { COLOR_MAP, ENTRY_MODE } from '../../util/constants';
import { CoreDate, CoreText, CoreNumber, CoreGroup, CoreToggle, CoreVSep, CoreSelect, CoreWindow, CoreButton, CoreGrid, CoreSuggest, showConfirm, CoreHSep } from '../../components';
import useLazyFetch from "../../hooks/useLazyFetch/useLazyFetch";
import { useToast } from '../../hooks/Toast';
import Instrumentos from './Instrumentos';
import Bancos from './Bancos';
import Clientes from './Clientes';
import CierreCajaProductos from './CierreCajaProductos';
import Entradas from './Entradas';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// Pantalla principal de Cierre de Caja.
// Esta vista combina datos de MySQL (persistidos) y SAINT (calculados del dia).
const CierreCaja = () => {
    // Hook central para llamadas al backend y UI de carga/error.
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();
    const { showToast } = useToast();

    // Guardamos fetchData en una ref para usar siempre la version mas reciente
    // sin forzar re-ejecuciones innecesarias de useEffect.
    const fetchDataRef = useRef(fetchData);

    // Mantiene la ref sincronizada cuando cambia fetchData.
    useEffect(() => {
        fetchDataRef.current = fetchData;
    }, [fetchData]);

    // Diferencia cambios de fecha por teclado (manual) versus selector de calendario.
    const fechaTypedChangeRef = useRef(false);

    // Datos de cabecera del cierre.
    // id: identificador del cierre en MySQL.
    // fecha/codusua: filtros principales de consulta.
    // cerrado: bandera de negocio ('0' abierto, '1' cerrado).
    const [formData, setFormData] = useState({
        id: '',
        fecha: '',
        codusua: '',
        cerrado: '',
    });

    // Controla si la seccion de detalle inferior se puede editar.
    // Se habilita cuando el cierre esta abierto y hay datos cargados.
    const [editable, setEditable] = useState(false);

    // Datos del grid 1 (resumen por medio de pago).
    const [gridData1, setGridData1] = useState([]);

    // Definicion visual del grid 1.
    // El campo total es el valor principal que estamos calculando/mostrando.
    const gridColumns1 = useMemo(() => [
        { label: 'ID', fieldName: 'id', width: '50px', type: 'string', hidden: true, },
        { label: 'IDPARENT', fieldName: 'idparent', width: '50px', type: 'string', hidden: true, },
        { label: 'MEDIO', fieldName: 'codtarj', width: '100px', type: 'string', },
        { label: 'TOTAL VENTAS', fieldName: 'total', width: '120px', type: 'number', },
        { label: 'RECIBIDO', fieldName: 'recibido', width: '120px', type: 'number', },
        { label: 'DIFERENCIA', fieldName: 'diferencia', width: '120px', type: 'number', },
    ], []);

    // Datos del grid 2 (detalle de instrumentos/bancos).
    const [gridData2, setGridData2] = useState([]);
    const [isInstrumentosModalOpen, setIsInstrumentosModalOpen] = useState(false);
    const [isBancosModalOpen, setIsBancosModalOpen] = useState(false);
    const [isClientesModalOpen, setIsClientesModalOpen] = useState(false);
    const [isEntradasModalOpen, setIsEntradasModalOpen] = useState(false);
    const [productosOptions, setProductosOptions] = useState([]);

    // Actualiza dt y monto del grid2 segun el total de productos (det3) al cerrar el modal.
    const handleGrid2DetailStatusChange = useCallback(({ rowId, hasDetail, totalDetail = 0 }) => {
        const normalizedRowId = String(rowId ?? '').trim();
        if (normalizedRowId === '') {
            return;
        }

        const toRoundedAmount = (value) => {
            const parsed = Number.parseFloat(String(value ?? '').replace(/,/g, ''));
            if (!Number.isFinite(parsed)) {
                return 0;
            }
            return Math.round(parsed * 100) / 100;
        };

        const normalizeCodtarjLocal = (value) => String(value ?? '').trim().toUpperCase();

        const nextDt = hasDetail ? '1' : '0';
        const nextMonto = toRoundedAmount(totalDetail);

        setGridData2((previousRows) => {
            let changed = false;

            const nextRows = previousRows.map((item) => {
                if (String(item?.id ?? '').trim() !== normalizedRowId) {
                    return item;
                }

                const currentDt = String(item?.dt ?? '0');
                const currentMonto = toRoundedAmount(item?.monto);

                if (currentDt === nextDt && currentMonto === nextMonto) {
                    return item;
                }

                changed = true;
                return {
                    ...item,
                    dt: nextDt,
                    monto: nextMonto,
                };
            });

            if (changed) {
                setGridData1((previousGrid1) => {
                    const montosPorCodtarj = new Map();

                    nextRows.forEach((rowItem) => {
                        const codtarj = normalizeCodtarjLocal(rowItem?.codtarj);
                        if (!codtarj) {
                            return;
                        }

                        const acumulado = montosPorCodtarj.get(codtarj) ?? 0;
                        montosPorCodtarj.set(codtarj, toRoundedAmount(acumulado + toRoundedAmount(rowItem?.monto)));
                    });

                    return previousGrid1.map((rowItem) => {
                        const codtarj = normalizeCodtarjLocal(rowItem?.codtarj);
                        const total = toRoundedAmount(rowItem?.total);
                        const recibido = toRoundedAmount(montosPorCodtarj.get(codtarj) ?? 0);

                        return {
                            ...rowItem,
                            codtarj,
                            total,
                            recibido,
                            diferencia: toRoundedAmount(total - recibido),
                        };
                    });
                });
            }

            return changed ? nextRows : previousRows;
        });

        setRecord((previous) => {
            if (String(previous?.id ?? '').trim() !== normalizedRowId) {
                return previous;
            }

            const currentDt = String(previous?.dt ?? '0');
            const currentMonto = toRoundedAmount(previous?.monto);
            if (currentDt === nextDt && currentMonto === nextMonto) {
                return previous;
            }

            return {
                ...previous,
                dt: nextDt,
                monto: nextMonto,
            };
        });
    }, []);

    // Modal de productos relacionados al registro seleccionado en grid2 (cierrecajadet3).
    const Grid2RowDetailModal = useCallback(({ open, row, close }) => (
        <CierreCajaProductos
            open={open}
            onClose={close}
            row={row}
            cabecera={formData}
            editable={editable && formData.cerrado !== '1'}
            productosOptions={productosOptions}
            onDetailStatusChange={handleGrid2DetailStatusChange}
        />
    ), [editable, formData, productosOptions, handleGrid2DetailStatusChange]);

    // Definicion visual del grid 2.
    const gridColumns2 = useMemo(() => [
        { label: 'ID', fieldName: 'id', width: '50px', type: 'string', hidden: true, },
        { label: 'IDPARENT', fieldName: 'idparent', width: '50px', type: 'string', hidden: true, },
        { label: 'IDINS', fieldName: 'idmed', width: '50px', type: 'string', hidden: true, },
        { label: 'INSTRUMENTO', fieldName: 'desinst', width: '250px', type: 'string', },
        { label: 'FECHA', fieldName: 'fecha', width: '160px', type: 'date', },
        { label: 'REFERENCIA', fieldName: 'referencia', width: '160px', type: 'string', },
        { label: 'IDBCO', fieldName: 'idban', width: '50px', type: 'string', hidden: true, },
        { label: 'BANCO', fieldName: 'desbco', width: '275px', type: 'string', },
        { label: 'MONTO', fieldName: 'monto', width: '160px', type: 'number', },
        { label: 'DT', fieldName: 'dt', width: '50px', type: 'string', hidden: true, },
        {
            label: '...',
            type: 'action',
            icon: <TbListDetails />,
            onClick: Grid2RowDetailModal,
            disabled: (row) => String(row?.id ?? '').trim() === '',
            width: '100px',
            color: (row) => String(row?.dt ?? '0') === '1' ? COLOR_MAP.success : '#9aa1af',
        }
    ], [Grid2RowDetailModal]);

    // Opciones visibles para la caja/usuario.
    const cajasOptions = useMemo(() => ([
        { value: 'CAJA01', label: 'CAJA 01' },
        { value: 'CAJA02', label: 'CAJA 02' },
        { value: 'CAJA03', label: 'CAJA 03' },
        { value: 'PEDRO', label: 'ALMACEN AGD/IN-BOND' },
    ]), []);

    // Plantilla base para crear/limpiar un registro del detalle (grid 2).
    const emptyRecord = {
        id: '',
        idparent: '',
        idmed: '',
        desinst: '',
        codtarj: '',
        fecha: new Date().toISOString().split('T')[0], // por defecto la fecha del dia.
        referencia: '',
        idban: '',
        desbco: '',
        monto: '',
        dt: '0'
    };

    // Registro actualmente en edicion para el grid 2.
    const [record, setRecord] = useState(emptyRecord);

    // Catalogos auxiliares para sugerencias/selectores.
    const [instrumentos, setInstrumentos] = useState([]);
    const [updateInstrumentosTrigger, setUpdateInstrumentosTrigger] = useState(false);
    const [bancos, setBancos] = useState([]);
    const [updateBancosTrigger, setUpdateBancosTrigger] = useState(false);

    // Normalizador de importes con redondeo a 2 decimales.
    const toAmount = (value) => {
        const text = String(value ?? '').replace(/,/g, '');
        const parsed = Number.parseFloat(text);
        if (!Number.isFinite(parsed)) {
            return 0;
        }
        return Math.round(parsed * 100) / 100;
    };

    // Normaliza codtarj para comparaciones/agrupaciones consistentes.
    const normalizeCodtarj = (value) => String(value ?? '').trim().toUpperCase();

    const isCompleteIsoDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value ?? '').trim());

    // Formatea fechas al estilo dd/mm/yyyy para el reporte.
    const formatDate = (rawDate) => {
        if (!rawDate) {
            return '';
        }

        const dateStr = String(rawDate).split('T')[0].split(' ')[0];
        const parts = dateStr.split('-');
        if (parts.length >= 3) {
            return `${parts[2]}/${parts[1]}/${parts[0]}`;
        }

        return dateStr;
    };

    const formatAmount = (value) => {
        return toAmount(value).toLocaleString('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        });
    };

    const buildResumenByCodtarj = (rows = []) => {
        const totals = new Map();

        rows.forEach((item) => {
            const codtarj = normalizeCodtarj(item?.codtarj ?? '');
            if (codtarj === '') {
                return;
            }

            const current = totals.get(codtarj) ?? 0;
            totals.set(codtarj, toAmount(current + toAmount(item?.monto)));
        });

        return Array.from(totals.entries())
            .map(([codtarj, total]) => ({ codtarj, total }))
            .sort((a, b) => a.codtarj.localeCompare(b.codtarj));
    };

    // Indices por id para resolver descripcion/codtarj rapidamente.
    const instrumentosById = useMemo(() => {
        const map = new Map();
        instrumentos.forEach((item) => {
            map.set(String(item.id ?? ''), item);
        });
        return map;
    }, [instrumentos]);

    const bancosById = useMemo(() => {
        const map = new Map();
        bancos.forEach((item) => {
            map.set(String(item.id ?? ''), item);
        });
        return map;
    }, [bancos]);

    // Enriquecemos cada fila de grid2 con descripciones para mostrarlas en pantalla.
    const hydrateGrid2Rows = useCallback((rows = []) => rows.map((row) => {
        const idmed = String(row.idmed ?? row.idinst ?? '');
        const idban = String(row.idban ?? row.idbco ?? '');
        const instrumento = instrumentosById.get(idmed);
        const banco = bancosById.get(idban);

        return {
            ...row,
            idmed,
            idban,
            codtarj: normalizeCodtarj(row.codtarj ?? instrumento?.codtarj ?? ''),
            desinst: row.desinst ?? instrumento?.descripcion ?? '',
            desbco: row.desbco ?? banco?.nombre ?? banco?.descripcion ?? '',
            monto: toAmount(row.monto),
            dt: String(row.dt ?? '0'),
        };
    }), [instrumentosById, bancosById]);

    // Recalcula diferencia del grid1 usando la suma de montos de grid2 por codtarj.
    const recalculateGrid1DifferenceByGrid2 = (rowsGrid1 = [], rowsGrid2 = []) => {
        const montosPorCodtarj = new Map();

        rowsGrid2.forEach((row) => {
            const codtarj = normalizeCodtarj(row.codtarj);
            if (!codtarj) {
                return;
            }

            const acumulado = montosPorCodtarj.get(codtarj) ?? 0;
            montosPorCodtarj.set(codtarj, toAmount(acumulado + toAmount(row.monto)));
        });

        return rowsGrid1.map((row) => {
            const codtarj = normalizeCodtarj(row.codtarj);
            const total = toAmount(row.total);
            const recibido = toAmount(montosPorCodtarj.get(codtarj) ?? 0);

            return {
                ...row,
                codtarj,
                total,
                recibido,
                diferencia: toAmount(total - recibido),
            };
        });
    };

    // Compacta las filas del grid1 al formato que necesita la API para persistencia.
    const buildGrid1Payload = (rowsGrid1 = [], idparent = '') => rowsGrid1
        .map((row) => ({
            id: row.id ?? '',
            idparent: idparent || row.idparent || '',
            codtarj: normalizeCodtarj(row.codtarj),
            total: toAmount(row.total),
            recibido: toAmount(row.recibido),
            diferencia: toAmount(row.diferencia),
        }))
        .filter((row) => row.codtarj !== '');

    // Carga instrumentos al montar y cada vez que aumenta el trigger.
    useEffect(() => {
        const fetchInstrumentos = async () => {
            const result = await fetchDataRef.current("instrumentosLoad", {});
            if (result.status) {
                setInstrumentos(result.data);
            }
        };
        fetchInstrumentos();
    }, [updateInstrumentosTrigger]);

    // Carga bancos al montar y cada vez que aumenta el trigger.
    useEffect(() => {
        const fetchBancos = async () => {
            const result = await fetchDataRef.current("bancosLoad", {});
            if (result.status) {
                setBancos(result.data);
            }
        };
        fetchBancos();
    }, [updateBancosTrigger]);

    // Carga productos de SAINT para reutilizarlos en el modal del boton de detalle de grid2.
    useEffect(() => {
        const fetchProductos = async () => {
            const result = await fetchDataRef.current('saintProductosLoad', {});
            if (!result?.status) {
                setProductosOptions([]);
                return;
            }

            setProductosOptions(Array.isArray(result.data) ? result.data : []);
        };

        fetchProductos();
    }, []);

    // Si cambian los catalogos, enriquecemos las filas existentes del grid2 con nombres actuales.
    useEffect(() => {
        setGridData2((prevRows) => {
            if (!Array.isArray(prevRows) || prevRows.length === 0) {
                return prevRows;
            }
            return hydrateGrid2Rows(prevRows);
        });
    }, [hydrateGrid2Rows]);

    // Fuerza recarga de instrumentos despues de cerrar el modal.
    const refreshInstrumentos = () => {
        setUpdateInstrumentosTrigger(prev => prev + 1);
    };

    // Fuerza recarga de bancos despues de cerrar el modal.
    const refreshBancos = () => {
        setUpdateBancosTrigger(prev => prev + 1);
    };

    // Limpia pantalla de trabajo sin borrar fecha/caja seleccionadas.
    // Esto evita que el usuario tenga que re-seleccionar filtros.
    const initializeForm = () => {
        setFormData((prev) => ({
            ...prev,
            id: '',
            cerrado: '',
        }));
        setGridData1([]);
        setGridData2([]);
        setEditable(false);
    };

    // Flujo principal de carga:
    // 1) Consulta MySQL para cabecera/detalle guardado.
    // 2) Si cerrado='1', usa MySQL tal cual.
    // 3) Si abierto, consulta SAINT y recalcula total por codtarj.
    const loadData = async (fecha, codusua) => {
        // Consulta principal de MySQL (cabecera + grids guardados).
        const cierreMySqlResult = await fetchDataRef.current('mySqlCierreCajaLoad', {
            fecha,
            codusua,
        });

        // Si falla, limpiamos para evitar mostrar basura previa.
        if (!cierreMySqlResult?.status) {
            initializeForm();
            return;
        }

        // Tomamos los segmentos de respuesta con defaults seguros.
        const cierreMySqlData = cierreMySqlResult.data ?? {};
        const registroCabecera = cierreMySqlData.r ?? {};
        const cierreMySqlGrid1 = Array.isArray(cierreMySqlData.grid1) ? cierreMySqlData.grid1 : [];
        const cierreMySqlGrid2 = Array.isArray(cierreMySqlData.grid2) ? cierreMySqlData.grid2 : [];

        // Normaliza cabecera para evitar undefined y mantener fecha/caja activas.
        const buildCabecera = () => ({
            id: registroCabecera?.id ?? '',
            cerrado: registroCabecera?.cerrado ?? '',
            fecha: registroCabecera?.fecha ?? fecha,
            codusua: registroCabecera?.codusua ?? codusua,
        });

        // Regla de negocio:
        // Si el cierre ya esta cerrado, NO recalcular desde SAINT.
        // Se muestran los valores persistedos en MySQL.
        if (registroCabecera.cerrado === '1') {
            const cabecera = buildCabecera();
            const cierreMySqlGrid2Updated = hydrateGrid2Rows(cierreMySqlGrid2);
            const cierreMySqlGrid1Persisted = cierreMySqlGrid1.map((row) => ({
                ...row,
                codtarj: normalizeCodtarj(row.codtarj),
                total: toAmount(row.total),
                recibido: toAmount(row.recibido),
                diferencia: toAmount(row.diferencia),
                idparent: cabecera.id || row.idparent || '',
            }));
            setEditable(false);
            setFormData((prev) => ({ ...prev, ...cabecera }));
            setGridData1(cierreMySqlGrid1Persisted);
            setGridData2(cierreMySqlGrid2Updated);
            return;
        }

        // Si esta abierto, consultamos SAINT para reconstruir total por codtarj.
        const cierreSaintResult = await fetchDataRef.current('saintCierreCajaLoad', {
            fecha,
            codusua,
        });

        // Si SAINT falla, limpiamos para mantener consistencia visual.
        if (!cierreSaintResult?.status) {
            initializeForm();
            return;
        }

        // Resultado crudo desde SAINT.
        const cierreSaint = Array.isArray(cierreSaintResult.data) ? cierreSaintResult.data : [];

        // Mapa acumulado por codtarj.
        // Clave: codtarj (1PC, 6USD, etc)
        // Valor: total convertido acumulado.
        // Este total convertido replica el comportamiento del modulo legado.
        const totalByCodtarj = new Map();
        cierreSaint.forEach((rowSaint) => {
            const codtarj = normalizeCodtarj(rowSaint.codtarj);
            const totalEfectivo = toAmount(rowSaint.totalefectivo);
            const totalTransferencias = toAmount(rowSaint.totaltransferencias);
            const tasa = Number.parseFloat(rowSaint.tasa);
            const tipotra = Number.parseInt(rowSaint.tipotra, 10);

            // Calculo convertido:
            // tipotra=0: division por tasa.
            // tipotra=1: multiplicacion por tasa.
            // otro valor: 0.
            let totalConvertido = 0;
            if (tipotra === 0 && Number.isFinite(tasa) && tasa !== 0) {
                totalConvertido = (totalEfectivo / tasa) + (totalTransferencias / tasa);
            } else if (tipotra === 1 && Number.isFinite(tasa)) {
                totalConvertido = (totalEfectivo * tasa) + (totalTransferencias * tasa);
            }

            // Acumula por codtarj porque puede venir mas de una fila SAINT.
            const currentTotal = totalByCodtarj.get(codtarj) ?? 0;
            totalByCodtarj.set(codtarj, toAmount(currentTotal + totalConvertido));
        });

        // Cabecera normalizada que usaremos para completar filas nuevas.
        const cabecera = buildCabecera();

        // Indice rapido de MySQL por codtarj para conservar metadatos (id, idparent, etc).
        const mySqlByCodtarj = new Map(
            cierreMySqlGrid1.map((rowMySql) => [normalizeCodtarj(rowMySql.codtarj), rowMySql]),
        );

        // Regla de negocio: en abierto, la base del grid1 la dicta SAINT.
        // Luego se mezcla con MySQL solo para conservar campos persistidos de la fila.
        const cierreMySqlGrid1Updated = Array.from(totalByCodtarj.entries()).map(([codtarj, totalSaint]) => {
            const rowMySql = mySqlByCodtarj.get(codtarj);
            const total = toAmount(totalSaint);

            return {
                // Si existe row en MySQL, la conservamos.
                // Si no existe, creamos una fila minima para poder pintar el grid.
                ...(rowMySql ?? {
                    id: '',
                    idparent: cabecera.id,
                }),
                codtarj,
                total,
                // Recibido siempre se calcula desde grid2 agrupado por codtarj.
                recibido: 0,
                // Diferencia base; luego se recalcula con los detalles del grid2.
                diferencia: total,
            };
        });

        const cierreMySqlGrid2Updated = hydrateGrid2Rows(cierreMySqlGrid2);
        const cierreMySqlGrid1Recalculated = recalculateGrid1DifferenceByGrid2(
            cierreMySqlGrid1Updated,
            cierreMySqlGrid2Updated,
        ).map((row) => ({
            ...row,
            idparent: cabecera.id || row.idparent || '',
        }));

        // Estado final cuando el cierre esta abierto.
        setEditable(true);
        setFormData((prev) => ({ ...prev, ...buildCabecera() }));
        setGridData1(cierreMySqlGrid1Recalculated);
        setGridData2(cierreMySqlGrid2Updated);
    };

    // Punto de entrada para cargar cierre desde UI (fecha/caja o boton Cargar).
    const handleChangeFechaCaja = (fecha = formData.fecha, codusua = formData.codusua) => {
        // Sin ambos filtros no se debe consultar.
        if (!fecha || !codusua) {
            initializeForm();
            return;
        }

        // Evita cargas mientras la fecha no sea una fecha completa.
        if (!isCompleteIsoDate(fecha)) {
            return;
        }

        // Ejecuta la carga principal.
        loadData(fecha, codusua);
    };

    const isOpenDocument = editable
        && formData.cerrado === '0'
        && String(formData.id ?? '').trim() !== '';
    const hasLoadedDocument = String(formData.id ?? '').trim() !== '';

    const getCajaColumnPosition = (codusua) => {
        const normalizedCaja = String(codusua ?? '').trim().toUpperCase();
        switch (normalizedCaja) {
            case 'CAJA01':
                return 1;
            case 'CAJA02':
                return 2;
            case 'CAJA03':
                return 3;
            case 'PEDRO':
                return 4;
            default:
                return 0;
        }
    };

    const handleGenerateCxCyEntradasReport = async () => {
        const idDocumento = String(formData.id ?? '').trim();
        if (idDocumento === '') {
            showToast('Debe cargar un documento antes de generar el reporte.', 'warning');
            return;
        }

        const reportWindow = window.open('', '_blank');
        if (!reportWindow) {
            showToast('El navegador bloqueó la ventana del reporte. Habilita los popups para este sitio.', 'warning');
            return;
        }

        reportWindow.document.write("<html><head><title>Generando reporte...</title></head><body style='font-family:Arial,sans-serif;padding:16px;'>Generando reporte, por favor espere...</body></html>");

        try {
            const response = await fetchDataRef.current('mySqlCierreCajaReporteCxcEntradas', {
                cabecera: {
                    id: formData.id,
                    fecha: formData.fecha,
                    codusua: formData.codusua,
                },
            });

            if (!response?.status) {
                reportWindow.close();
                return;
            }

            const reportData = response.data ?? {};
            const cabecera = reportData.cabecera ?? {};
            const salidas = Array.isArray(reportData.salidas) ? reportData.salidas : [];
            const entradas = Array.isArray(reportData.entradas) ? reportData.entradas : [];

            if (salidas.length === 0 && entradas.length === 0) {
                showToast('No hay datos para mostrar en el reporte.', 'warning');
                reportWindow.close();
                return;
            }

            const doc = new jsPDF({
                orientation: 'landscape',
                unit: 'mm',
                format: 'letter',
            });

            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();
            const marginLeft = 10;
            const marginRight = 10;
            const topContentY = 30;
            const bottomLimitY = pageHeight - 12;
            const drawnHeaderPages = new Set();

            const getCurrentPageNumber = () => {
                if (typeof doc.getNumberOfPages === 'function') {
                    return doc.getNumberOfPages();
                }

                return doc.internal.getNumberOfPages();
            };

            const drawPageHeader = (pageNumber) => {
                if (drawnHeaderPages.has(pageNumber)) {
                    return;
                }

                drawnHeaderPages.add(pageNumber);

                doc.setFontSize(10);
                doc.setFont(undefined, 'normal');
                doc.text('Almacenadora Saiver, C.A.', 10, 10);

                doc.setFontSize(7);
                doc.text(`Pagina: ${pageNumber}`, pageWidth - 10, 10, { align: 'right' });
                doc.text('CARRETERA VIA LA RAYA, LOCAL SIN NUMERO', 10, 14);
                doc.text(`Fecha de Emision: ${new Date().toLocaleDateString('es-VE')}`, pageWidth - 10, 14, { align: 'right' });
                doc.text('RIF: J-30677669-9', 10, 18);

                doc.setFontSize(12);
                doc.setFont(undefined, 'bold');
                doc.text('Reporte CxC y Entradas', pageWidth / 2, 14, { align: 'center' });

                doc.setFontSize(8);
                doc.setFont(undefined, 'normal');
                const captionId = String(cabecera?.id ?? formData.id ?? '').trim();
                const captionFecha = formatDate(cabecera?.fecha ?? formData.fecha);
                const captionCaja = String(cabecera?.codusua ?? formData.codusua ?? '').trim();
                doc.text(`Documento: ${captionId}    Fecha: ${captionFecha}    Caja: ${captionCaja}`, pageWidth / 2, 19, { align: 'center' });
            };

            let currentY = topContentY;
            drawPageHeader(getCurrentPageNumber());

            const ensureSpace = (requiredHeight = 8) => {
                if (currentY + requiredHeight <= bottomLimitY) {
                    return;
                }

                doc.addPage();
                currentY = topContentY;
                drawPageHeader(getCurrentPageNumber());
            };

            const drawSection = (sectionLabel, sectionRows = []) => {
                ensureSpace(9);

                doc.setFontSize(10);
                doc.setFont(undefined, 'bold');
                doc.text(sectionLabel, marginLeft, currentY);
                currentY += 1.5;

                doc.setLineWidth(0.2);
                doc.line(marginLeft, currentY, pageWidth - marginRight, currentY);
                currentY += 2;

                const detailRows = sectionRows.length > 0
                    ? sectionRows.map((item) => ([
                        formatDate(item?.fecha ?? cabecera?.fecha ?? formData.fecha),
                        String(item?.cliente ?? ''),
                        String(item?.cantidad ?? ''),
                        String(item?.codigo ?? ''),
                        String(item?.descrip ?? ''),
                        normalizeCodtarj(item?.codtarj ?? ''),
                        String(item?.instrumento ?? ''),
                        formatAmount(item?.monto),
                    ]))
                    : [['', '', '', '', 'SIN REGISTROS', '', '', '0.00']];

                autoTable(doc, {
                    startY: currentY,
                    margin: { left: marginLeft, right: marginRight },
                    head: [[
                        'FECHA',
                        'CLIENTE',
                        'CANTIDAD',
                        'CODIGO',
                        'DESCRIPCION',
                        'MONEDA',
                        'INSTRUMENTO',
                        'MONTO',
                    ]],
                    body: detailRows,
                    theme: 'grid',
                    styles: { fontSize: 7, cellPadding: 1.2 },
                    headStyles: {
                        fillColor: [200, 200, 200],
                        textColor: [0, 0, 0],
                        fontStyle: 'bold',
                    },
                    columnStyles: {
                        2: { halign: 'right' },
                        7: { halign: 'right' },
                    },
                    didDrawPage: (data) => {
                        drawPageHeader(data.pageNumber);
                    },
                });

                currentY = (doc.lastAutoTable?.finalY ?? currentY) + 2;

                const resumenRows = buildResumenByCodtarj(sectionRows).map((item) => ([
                    item.codtarj,
                    formatAmount(item.total),
                ]));

                ensureSpace(6);

                doc.setFontSize(8);
                doc.setFont(undefined, 'bold');
                doc.text(`Resumen por Moneda (${sectionLabel})`, marginLeft, currentY);
                currentY += 1.5;

                autoTable(doc, {
                    startY: currentY,
                    margin: { left: marginLeft, right: marginRight },
                    tableWidth: 70,
                    head: [['MONEDA', 'TOTAL']],
                    body: resumenRows.length > 0 ? resumenRows : [['', '0.00']],
                    theme: 'grid',
                    styles: { fontSize: 7, cellPadding: 1.2 },
                    headStyles: {
                        fillColor: [220, 220, 220],
                        textColor: [0, 0, 0],
                        fontStyle: 'bold',
                    },
                    columnStyles: {
                        1: { halign: 'right' },
                    },
                    didDrawPage: (data) => {
                        drawPageHeader(data.pageNumber);
                    },
                });

                currentY = (doc.lastAutoTable?.finalY ?? currentY) + 3;
            };

            drawSection('Salidas', salidas);

            ensureSpace(5);
            doc.setLineWidth(0.4);
            doc.line(marginLeft, currentY, pageWidth - marginRight, currentY);
            currentY += 3;

            drawSection('Entradas', entradas);

            const pdfDataUri = doc.output('datauristring');
            reportWindow.document.open();
            reportWindow.document.write(`<html><head><title>Reporte CxC y Entradas</title><style>html,body{margin:0;height:100%;overflow:hidden;}</style></head><body><iframe width='100%' height='100%' src='${pdfDataUri}' frameborder='0'></iframe></body></html>`);
            reportWindow.document.close();
        } catch (error) {
            console.error('Error al generar el reporte CxC y Entradas:', error);
            showToast('No se pudo generar el reporte CxC y Entradas.', 'error');
            reportWindow.close();
        }
    };

    const handleGenerateCierreCajaReport = async () => {
        const idDocumento = String(formData.id ?? '').trim();
        if (idDocumento === '') {
            showToast('Debe cargar un documento antes de generar el reporte.', 'warning');
            return;
        }

        if (!formData.fecha || !formData.codusua) {
            showToast('Debe indicar fecha y caja para generar el reporte.', 'warning');
            return;
        }

        const reportWindow = window.open('', '_blank');
        if (!reportWindow) {
            showToast('El navegador bloqueó la ventana del reporte. Habilita los popups para este sitio.', 'warning');
            return;
        }

        reportWindow.document.write("<html><head><title>Generando reporte...</title></head><body style='font-family:Arial,sans-serif;padding:16px;'>Generando reporte, por favor espere...</body></html>");

        try {
            const cierreSaintResult = await fetchDataRef.current('saintCierreCajaLoad', {
                fecha: formData.fecha,
                codusua: formData.codusua,
            });

            if (!cierreSaintResult?.status) {
                reportWindow.close();
                return;
            }

            const cierreSaintRows = Array.isArray(cierreSaintResult.data) ? cierreSaintResult.data : [];
            const totalVentasBs = cierreSaintRows.reduce((acum, item) => {
                return toAmount(acum + toAmount(item?.totalefectivo) + toAmount(item?.totaltransferencias));
            }, 0);

            const mediosPagoResult = await fetchDataRef.current('saintLoadMediosPago', {});
            const mediosPagoRows = mediosPagoResult?.status && Array.isArray(mediosPagoResult.data)
                ? mediosPagoResult.data
                : [];

            const cambioByCodtarj = new Map();
            const registerCambio = (row) => {
                const codtarj = normalizeCodtarj(row?.codtarj);
                if (!codtarj || cambioByCodtarj.has(codtarj)) {
                    return;
                }

                const tasa = toAmount(row?.tasa);
                const tipotraRaw = Number.parseInt(String(row?.tipotra ?? row?.tipooper ?? ''), 10);
                const tipotra = tipotraRaw === 0 || tipotraRaw === 1 ? tipotraRaw : null;
                cambioByCodtarj.set(codtarj, {
                    tasa,
                    tipotra,
                });
            };

            // Fuente principal: detalle de ventas retornado por saintCierreCajaLoad.
            cierreSaintRows.forEach((item) => registerCambio(item));

            // Respaldo cuando algun instrumento no este en el detalle del cierre.
            mediosPagoRows.forEach((item) => registerCambio(item));

            const convertBsToCurrency = (amountBs, cambio) => {
                if (!cambio || !Number.isFinite(cambio?.tasa) || cambio.tasa <= 0) {
                    return 0;
                }

                if (cambio.tipotra === 0) {
                    return toAmount(toAmount(amountBs) / cambio.tasa);
                }

                if (cambio.tipotra === 1) {
                    return toAmount(toAmount(amountBs) * cambio.tasa);
                }

                return 0;
            };

            const convertCurrencyToBs = (amountCurrency, cambio) => {
                if (!cambio || !Number.isFinite(cambio?.tasa) || cambio.tasa <= 0) {
                    return 0;
                }

                if (cambio.tipotra === 0) {
                    return toAmount(toAmount(amountCurrency) * cambio.tasa);
                }

                if (cambio.tipotra === 1) {
                    return toAmount(toAmount(amountCurrency) / cambio.tasa);
                }

                return 0;
            };

            const usdCambio = cambioByCodtarj.get('6USD');
            const convertToUsd = (amountCurrency, codtarj) => {
                const normalizedCodtarj = normalizeCodtarj(codtarj);
                if (normalizedCodtarj === '6USD') {
                    return toAmount(amountCurrency);
                }

                const cambioOrigen = cambioByCodtarj.get(normalizedCodtarj);
                if (!cambioOrigen || !usdCambio) {
                    return 0;
                }

                const amountBs = convertCurrencyToBs(amountCurrency, cambioOrigen);
                return convertBsToCurrency(amountBs, usdCambio);
            };

            // El total en USD del encabezado debe coincidir con Grid 1.
            const totalVentasUsd = toAmount(gridData1.reduce((acum, item) => {
                const montoGrid1 = toAmount(item?.total);
                const codtarj = normalizeCodtarj(item?.codtarj);
                return acum + convertToUsd(montoGrid1, codtarj);
            }, 0));

            const cajaColumn = getCajaColumnPosition(formData.codusua);
            const detailRows = gridData2.length > 0
                ? gridData2.map((item) => {
                    const instrumento = String(item?.desinst ?? '').trim() || String(item?.idmed ?? '').trim();
                    const monto = formatAmount(item?.monto);
                    const codtarj = normalizeCodtarj(item?.codtarj);
                    const cambio = cambioByCodtarj.get(codtarj);

                    return [
                        instrumento,
                        Number.isFinite(cambio?.tasa) ? formatAmount(cambio.tasa) : '',
                        cajaColumn === 1 ? monto : '',
                        cajaColumn === 2 ? monto : '',
                        cajaColumn === 3 ? monto : '',
                        cajaColumn === 4 ? monto : '',
                    ];
                })
                : [['SIN REGISTROS', '', '', '', '', '']];

            const totalCierreCajaUsd = toAmount(gridData2.reduce((acum, item) => {
                const monto = toAmount(item?.monto);
                const codtarj = normalizeCodtarj(item?.codtarj);
                return acum + convertToUsd(monto, codtarj);
            }, 0));
            const totalRow = [[
                'Total Cierre de Caja (USD)',
                '',
                cajaColumn === 1 ? formatAmount(totalCierreCajaUsd) : '',
                cajaColumn === 2 ? formatAmount(totalCierreCajaUsd) : '',
                cajaColumn === 3 ? formatAmount(totalCierreCajaUsd) : '',
                cajaColumn === 4 ? formatAmount(totalCierreCajaUsd) : '',
            ]];

            const doc = new jsPDF({
                orientation: 'portrait',
                unit: 'mm',
                format: 'letter',
            });

            const pageWidth = doc.internal.pageSize.getWidth();
            const marginLeft = 10;
            const marginRight = 10;
            const topContentY = 30;
            const drawnHeaderPages = new Set();

            const getCurrentPageNumber = () => {
                if (typeof doc.getNumberOfPages === 'function') {
                    return doc.getNumberOfPages();
                }

                return doc.internal.getNumberOfPages();
            };

            const drawPageHeader = (pageNumber) => {
                if (drawnHeaderPages.has(pageNumber)) {
                    return;
                }

                drawnHeaderPages.add(pageNumber);

                doc.setFontSize(10);
                doc.setFont(undefined, 'normal');
                doc.text('Almacenadora Saiver, C.A.', 10, 10);

                doc.setFontSize(7);
                doc.text(`Pagina: ${pageNumber}`, pageWidth - 10, 10, { align: 'right' });
                doc.text('CARRETERA VIA LA RAYA, LOCAL SIN NUMERO', 10, 14);
                doc.text(`Fecha de Emision: ${new Date().toLocaleDateString('es-VE')}`, pageWidth - 10, 14, { align: 'right' });
                doc.text('RIF: J-30677669-9', 10, 18);

                doc.setFontSize(12);
                doc.setFont(undefined, 'bold');
                doc.text('Cierre de Ventas Diarias', pageWidth / 2, 14, { align: 'center' });

                doc.setFontSize(8);
                doc.setFont(undefined, 'normal');
                const captionId = String(formData.id ?? '').trim();
                const captionFecha = formatDate(formData.fecha);
                const captionCaja = String(formData.codusua ?? '').trim();
                doc.text(`Documento: ${captionId}    Fecha: ${captionFecha}    Caja: ${captionCaja}`, pageWidth / 2, 19, { align: 'center' });
            };

            let currentY = topContentY;
            drawPageHeader(getCurrentPageNumber());

            doc.setFontSize(9);
            doc.setFont(undefined, 'bold');
            doc.text(`Total de Ventas en USD.: ${formatAmount(totalVentasUsd)}`, marginLeft, currentY);
            doc.text(`Total de Ventas en Bs.: ${formatAmount(totalVentasBs)}`, pageWidth - marginRight, currentY, { align: 'right' });
            currentY += 1.5;

            doc.setLineWidth(0.2);
            doc.line(marginLeft, currentY, pageWidth - marginRight, currentY);
            currentY += 4;

            doc.setFontSize(9);
            doc.setFont(undefined, 'bold');
            doc.text('Cierre de Caja (Pto. de Ventas / Otros Instrumentos de Ventas)', marginLeft, currentY);
            currentY += 2;

            autoTable(doc, {
                startY: currentY,
                margin: { left: marginLeft, right: marginRight },
                head: [[
                    'INSTRUMENTO DE VENTAS',
                    'CAMBIO',
                    'MONTO CAJA 1',
                    'MONTO CAJA 2',
                    'MONTO CAJA 3',
                    'MONTO ALMACEN',
                ]],
                body: detailRows,
                foot: totalRow,
                showFoot: 'lastPage',
                theme: 'grid',
                styles: { fontSize: 7, cellPadding: 1.2 },
                headStyles: {
                    fillColor: [200, 200, 200],
                    textColor: [0, 0, 0],
                    fontStyle: 'bold',
                },
                footStyles: {
                    fillColor: [240, 240, 240],
                    textColor: [0, 0, 0],
                    fontStyle: 'bold',
                    halign: 'right',
                },
                columnStyles: {
                    0: { cellWidth: 56 },
                    1: { cellWidth: 20, halign: 'right' },
                    2: { cellWidth: 30, halign: 'right' },
                    3: { cellWidth: 30, halign: 'right' },
                    4: { cellWidth: 30, halign: 'right' },
                    5: { cellWidth: 30, halign: 'right' },
                },
                didParseCell: (data) => {
                    if (data.section === 'foot' && data.column.index === 0) {
                        data.cell.styles.halign = 'left';
                    }

                    if ((data.section === 'body' || data.section === 'foot') && data.column.index >= 1) {
                        data.cell.styles.halign = 'right';
                    }
                },
                didDrawPage: (data) => {
                    drawPageHeader(data.pageNumber);
                },
            });

            const pdfDataUri = doc.output('datauristring');
            reportWindow.document.open();
            reportWindow.document.write(`<html><head><title>Reporte Cierre de Caja</title><style>html,body{margin:0;height:100%;overflow:hidden;}</style></head><body><iframe width='100%' height='100%' src='${pdfDataUri}' frameborder='0'></iframe></body></html>`);
            reportWindow.document.close();
        } catch (error) {
            console.error('Error al generar el reporte Cierre de Caja:', error);
            showToast('No se pudo generar el reporte Cierre de Caja.', 'error');
            reportWindow.close();
        }
    };

    // Cierra el documento solo si no existen diferencias y el usuario confirma la accion.
    const handleCloseDocument = () => {
        if (!isOpenDocument) {
            return;
        }

        const hasDifferences = gridData1.some((row) => Math.abs(toAmount(row?.diferencia)) > 0.009);
        if (hasDifferences) {
            showToast('Hasta que el documento no tenga diferencias (0.00) en todos los medios no se puede cerrar.', 'warning');
            return;
        }

        showConfirm({
            icon: <FaLock size={16} />,
            text: 'Esta seguro de realizar el cierre del documento? Esta accion no se puede revertir.',
            okLabel: 'Cerrar Documento',
            cancelLabel: 'Cancelar',
            color: COLOR_MAP.error,
            okAction: async () => {
                const closeResult = await fetchDataRef.current('mySqlCierreCajaCloseDocument', {
                    cabecera: {
                        id: formData.id,
                        fecha: formData.fecha,
                        codusua: formData.codusua,
                    },
                    grid1: buildGrid1Payload(gridData1, formData.id),
                });

                if (!closeResult?.status) {
                    return;
                }

                setFormData((prev) => ({
                    ...prev,
                    cerrado: '1',
                }));
                setEditable(false);
                resetRecord();
                await loadData(formData.fecha, formData.codusua);
            },
        });
    };

    // Devuelve el formulario de captura del grid2 a su estado base.
    const resetRecord = () => {
        const defaultFecha = formData.fecha || new Date().toISOString().split('T')[0];
        setRecord({
            ...emptyRecord,
            fecha: defaultFecha,
        });
    };

    // Toma una fila del grid2 y la sube al formulario para edicion.
    const handleEditDetalle2 = ({ row }) => {
        if (!editable || formData.cerrado === '1') {
            return;
        }

        const idmed = String(row?.idmed ?? row?.idinst ?? '').trim();
        const idban = String(row?.idban ?? row?.idbco ?? '').trim();
        const instrumento = instrumentosById.get(idmed);
        const banco = bancosById.get(idban);

        setRecord({
            ...emptyRecord,
            ...row,
            id: String(row?.id ?? '').trim(),
            idparent: String(row?.idparent ?? formData.id ?? '').trim(),
            idmed,
            desinst: String(row?.desinst ?? instrumento?.descripcion ?? ''),
            codtarj: normalizeCodtarj(row?.codtarj ?? instrumento?.codtarj ?? ''),
            fecha: String(row?.fecha ?? formData.fecha ?? new Date().toISOString().split('T')[0]),
            referencia: String(row?.referencia ?? '').trim(),
            idban,
            desbco: String(row?.desbco ?? banco?.nombre ?? banco?.descripcion ?? ''),
            monto: toAmount(row?.monto),
            dt: String(row?.dt ?? '0'),
        });
    };

    // Guarda un detalle de grid2 (inserta o actualiza), persiste en MySQL y recalcula grid1.
    const handleInsertDetalle2 = async () => {
        if (!editable || formData.cerrado === '1') {
            return;
        }

        if (!formData.fecha || !formData.codusua) {
            return;
        }

        const idmed = String(record.idmed ?? '').trim();
        const fechaDetalle = String(record.fecha ?? '').trim();
        const monto = toAmount(record.monto);

        if (idmed === '') {
            return;
        }

        if (fechaDetalle === '') {
            return;
        }

        if (monto < 0) {
            return;
        }

        const instrumento = instrumentosById.get(idmed);
        if (!instrumento) {
            return;
        }

        const codtarj = normalizeCodtarj(instrumento.codtarj);
        if (codtarj === '') {
            return;
        }

        const idban = String(record.idban ?? '').trim();
        const banco = bancosById.get(idban);
        const editingRowId = String(record.id ?? '').trim();
        const isEditingRow = editingRowId !== '';
        const rowDraft = {
            id: editingRowId,
            idparent: formData.id,
            idmed,
            desinst: instrumento.descripcion ?? '',
            codtarj,
            fecha: fechaDetalle,
            referencia: String(record.referencia ?? '').trim(),
            idban,
            desbco: banco?.nombre ?? banco?.descripcion ?? '',
            monto,
            dt: String(record.dt ?? '0'),
        };

        const replaceRowById = (rows, rowId, nextRow) => {
            let replaced = false;
            const updatedRows = rows.map((item) => {
                if (String(item.id ?? '') !== rowId) {
                    return item;
                }
                replaced = true;
                return nextRow;
            });
            if (!replaced) {
                updatedRows.push(nextRow);
            }
            return updatedRows;
        };

        const nextGrid2 = isEditingRow
            ? replaceRowById(gridData2, editingRowId, rowDraft)
            : [...gridData2, rowDraft];
        const nextGrid1 = recalculateGrid1DifferenceByGrid2(gridData1, nextGrid2);

        const saveResult = await fetchDataRef.current('mySqlCierreCajaDetalle2Save', {
            cabecera: {
                id: formData.id,
                fecha: formData.fecha,
                codusua: formData.codusua,
                cerrado: formData.cerrado === '' ? '0' : formData.cerrado,
            },
            detalle2: {
                id: rowDraft.id,
                idmed: rowDraft.idmed,
                codtarj: rowDraft.codtarj,
                fecha: rowDraft.fecha,
                referencia: rowDraft.referencia,
                idban: rowDraft.idban,
                monto: rowDraft.monto,
                dt: rowDraft.dt,
            },
            grid1: buildGrid1Payload(nextGrid1, formData.id),
        });

        if (!saveResult?.status) {
            return;
        }

        const idparent = String(saveResult.data?.idparent ?? formData.id ?? '');
        const id = String(saveResult.data?.id ?? '');

        const persistedRow = {
            ...rowDraft,
            id,
            idparent,
        };

        const persistedGrid1 = nextGrid1.map((row) => ({
            ...row,
            idparent: idparent || row.idparent || '',
        }));

        const persistedGrid2 = isEditingRow
            ? replaceRowById(gridData2, editingRowId, persistedRow)
            : [...gridData2, persistedRow];

        setFormData((prev) => ({
            ...prev,
            id: idparent,
            cerrado: prev.cerrado === '' ? '0' : prev.cerrado,
        }));
        setGridData1(persistedGrid1);
        setGridData2(persistedGrid2);
        resetRecord();
    };

    // Elimina un detalle de grid2 con persistencia y recalculo de diferencias en grid1.
    const handleDeleteDetalle2 = ({ row, rowIndex }) => {
        if (!editable || formData.cerrado === '1') {
            return;
        }

        showConfirm({
            text: 'Desea eliminar el registro seleccionado?',
            okLabel: 'Eliminar',
            cancelLabel: 'Cancelar',
            color: COLOR_MAP.warning,
            okAction: async () => {
                const rowId = String(row?.id ?? '').trim();
                const nextGrid2 = rowId !== ''
                    ? gridData2.filter((item) => String(item.id ?? '') !== rowId)
                    : gridData2.filter((_, index) => index !== rowIndex);

                const nextGrid1 = recalculateGrid1DifferenceByGrid2(gridData1, nextGrid2).map((item) => ({
                    ...item,
                    idparent: formData.id || item.idparent || '',
                }));

                if (rowId !== '') {
                    const deleteResult = await fetchDataRef.current('mySqlCierreCajaDetalle2Delete', {
                        cabecera: {
                            id: formData.id,
                            fecha: formData.fecha,
                            codusua: formData.codusua,
                        },
                        detalle2: {
                            id: rowId,
                        },
                        grid1: buildGrid1Payload(nextGrid1, formData.id),
                    });

                    if (!deleteResult?.status) {
                        return;
                    }
                }

                setGridData2(nextGrid2);
                setGridData1(nextGrid1);
                if (rowId !== '' && String(record.id ?? '') === rowId) {
                    resetRecord();
                }
            },
        });
    };

    const handleStatusButtonClick = useCallback(() => {
        // Boton solo informativo: no ejecuta accion.
    }, []);

    const statusButtonConfig = useMemo(() => {
        if (formData.cerrado === '0') {
            return {
                icon: <FaLockOpen size={16} />,
                color: COLOR_MAP.success,
                disabled: false,
            };
        }

        if (formData.cerrado === '1') {
            return {
                icon: <FaLock size={16} />,
                color: COLOR_MAP.error,
                disabled: false,
            };
        }

        return {
            // Tercer estado: registro nuevo no guardado.
            icon: <FaRegFile size={16} />,
            color: COLOR_MAP.info,
            disabled: false,
        };
    }, [formData.cerrado]);

    const handleCancelDetalle2Edit = () => {
        if (!editable || formData.cerrado === '1') {
            return;
        }

        resetRecord();
    };

    const isEditingDetalle2Row = String(record?.id ?? '').trim() !== '';
    const canCancelDetalle2Edit = editable
        && formData.cerrado !== '1'
        && isEditingDetalle2Row;
    const isEditingRowWithProducts = String(record?.id ?? '').trim() !== '' && String(record?.dt ?? '0') === '1';

    // Estilos locales de layout.
    const styles = {
        flexContainer: {
            display: "flex",
            alignItems: "flex-end",
            gap: "20px",
        },
        flexCenterContainer: {
            display: "flex",
            justifyContent: "center",
        },
    };

    return (
        <>
            {/* Contenedor centrado de la pantalla */}
            <div style={styles.flexCenterContainer}>
                <CoreWindow
                    title="Cierre de Caja"
                >
                    {/* Bloque de filtros y acciones principales */}
                    <CoreGroup
                        label="Datos del Cierre"
                    >
                        <div style={{ ...styles.flexContainer, justifyContent: 'space-between' }}>
                            <div style={styles.flexContainer}>
                                {/* ID interno del cierre (oculto al usuario) */}
                                <CoreText
                                    label="Id"
                                    value={formData.id}
                                    disabled={true}
                                    width="100px"
                                    visible={false}
                                />
                                {/* Fecha: actualiza estado y dispara recarga */}
                                <CoreDate
                                    label="Fecha"
                                    value={formData.fecha}
                                    onChange={(e) => {
                                        const nextFecha = e.target.value;
                                        const isTypedChange = fechaTypedChangeRef.current;
                                        fechaTypedChangeRef.current = false;

                                        setFormData((prev) => ({ ...prev, fecha: nextFecha }));

                                        // Seleccion por calendario: dispara carga inmediata una sola vez.
                                        if (!isTypedChange) {
                                            handleChangeFechaCaja(nextFecha, formData.codusua);
                                        }
                                    }}
                                    onKeyDown={(event) => {
                                        // Cambios con teclado no deben disparar carga inmediata.
                                        if (event?.key !== 'Enter' && !event?.metaKey && !event?.ctrlKey && !event?.altKey) {
                                            fechaTypedChangeRef.current = true;
                                        }
                                    }}
                                    onEnter={(event) => {
                                        const committedFecha = String(event?.target?.value ?? '').trim();
                                        fechaTypedChangeRef.current = false;
                                        setFormData((prev) => ({ ...prev, fecha: committedFecha }));
                                        handleChangeFechaCaja(committedFecha, formData.codusua);
                                    }}
                                    ignoreFormState={true}
                                />
                                {/* Caja/usuario: actualiza estado y dispara recarga */}
                                <CoreSelect
                                    label="Caja"
                                    options={cajasOptions}
                                    value={formData.codusua}
                                    onChange={(e) => {
                                        const nextCodusua = e.target.value;
                                        setFormData((prev) => ({ ...prev, codusua: nextCodusua }));
                                        handleChangeFechaCaja(formData.fecha, nextCodusua);
                                    }}
                                    ignoreFormState={true}
                                />
                                {/* Estado visual del cierre: candado abierto/cerrado segun estado */}
                                <CoreButton
                                    label=""
                                    icon={statusButtonConfig.icon}
                                    onClick={handleStatusButtonClick}
                                    color={statusButtonConfig.color}
                                    ignoreFormState={true}
                                    disabled={statusButtonConfig.disabled}
                                    width="50px"
                                />
                            </div>
                            <div style={{ marginRight: '20px' }}>
                                <CoreButton
                                    label="Cerrar Documento"
                                    onClick={handleCloseDocument}
                                    color={COLOR_MAP.error}
                                    ignoreFormState={true}
                                    width={'200px'}
                                    disabled={!isOpenDocument}
                                />
                            </div>
                        </div>
                    </CoreGroup>
                    <CoreVSep />
                    {/* Bloque de detalle: grids y gestores */}
                    <CoreGroup
                        label="Detalle del Cierre"
                    >
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <div>
                                {/* Grid 1: resumen por medio de pago */}
                                <CoreGrid
                                    columns={gridColumns1}
                                    data={gridData1}
                                    rowDisplayCount={3}
                                    width="250px"
                                    editEnabled={false}
                                    deleteEnabled={false}
                                />
                            </div>
                            {/* Opciones y gestores */}
                            <div style={{ display: 'flex', gap: '20px' }}>
                                {/* Gestores */}
                                <div>
                                    {/* Botones para administrar catalogos auxiliares */}
                                    <CoreGroup
                                        label="Catalogos, Entradas y Reportes"
                                    >
                                        <div style={{ ...styles.flexContainer, alignItems: 'flex-start' }}>
                                            <div>
                                                <div>
                                                    <CoreButton
                                                        icon={<FaRegCreditCard />}
                                                        label="Instrumentos"
                                                        onClick={() => {
                                                            setIsInstrumentosModalOpen(true);
                                                        }}
                                                        color={COLOR_MAP.notify}
                                                        ignoreFormState={true}
                                                        width={'250px'}
                                                    />
                                                </div>
                                                <CoreVSep />
                                                <div>
                                                    <CoreButton
                                                        icon={<FaUniversity />}
                                                        label="Bancos"
                                                        onClick={() => {
                                                            setIsBancosModalOpen(true);
                                                        }}
                                                        color={COLOR_MAP.notify}
                                                        ignoreFormState={true}
                                                        width={'250px'}
                                                    />
                                                </div>
                                                <CoreVSep />
                                                <div>
                                                    <CoreButton
                                                        icon={<FaRegFilePdf />}
                                                        label="Reporte CxC y Entradas"
                                                        onClick={handleGenerateCxCyEntradasReport}
                                                        color={COLOR_MAP.notify}
                                                        ignoreFormState={true}
                                                        width={'250px'}
                                                        disabled={!hasLoadedDocument}
                                                    />
                                                </div>
                                            </div>
                                            <div>
                                                <div>
                                                    <CoreButton
                                                        icon={<FaUsers />}
                                                        label="Clientes"
                                                        onClick={() => {
                                                            setIsClientesModalOpen(true);
                                                        }}
                                                        color={COLOR_MAP.notify}
                                                        ignoreFormState={true}
                                                        width={'250px'}
                                                    />
                                                </div>
                                                <CoreVSep />
                                                <div>
                                                    <CoreButton
                                                        icon={<FaList size={16} />}
                                                        label="Entradas"
                                                        onClick={() => {
                                                            setIsEntradasModalOpen(true);
                                                        }}
                                                        color={COLOR_MAP.notify}
                                                        ignoreFormState={true}
                                                        width={'250px'}
                                                        disabled={!formData.fecha || !formData.codusua}
                                                    />
                                                </div>
                                                <CoreVSep />
                                                <div>
                                                    <CoreButton
                                                        icon={<FaRegFilePdf />}
                                                        label="Reporte Cierre de Caja"
                                                        onClick={handleGenerateCierreCajaReport}
                                                        color={COLOR_MAP.notify}
                                                        ignoreFormState={true}
                                                        width={'250px'}
                                                        disabled={!hasLoadedDocument}
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </CoreGroup>
                                </div>
                            </div>
                        </div>
                        <CoreVSep />
                        {/* Fila de captura para detalle (grid 2) */}
                        <div style={{ display: "flex", alignItems: "flex-end", gap: '10px' }}>
                            <CoreSuggest
                                label="Instrumento"
                                value={record.idmed}
                                options={instrumentos.map((item) => ({ id: item.id, descripcion: item.descripcion }))}
                                fieldId="id"
                                displayField="descripcion"
                                filterFields={['descripcion']}
                                onSelect={(value) => {
                                    const idmed = String(value ?? '').trim();
                                    const selectedInstrumento = instrumentosById.get(idmed);
                                    setRecord(prev => ({
                                        ...prev,
                                        idmed,
                                        desinst: selectedInstrumento?.descripcion ?? '',
                                        codtarj: normalizeCodtarj(selectedInstrumento?.codtarj ?? ''),
                                    }));
                                }}
                                entryMode={ENTRY_MODE.UPPER}
                                ignoreFormState={true}
                                disabled={!editable}
                                width="260px"
                            />
                            {/* Fecha del detalle */}
                            <CoreDate
                                label="Fecha"
                                value={record.fecha}
                                onChange={(e) => setRecord(prev => ({ ...prev, fecha: e.target.value }))}
                                ignoreFormState={true}
                                disabled={!editable}
                                width="150px"
                            />
                            {/* Referencia libre */}
                            <CoreText
                                label="Referencia"
                                value={record.referencia}
                                onChange={(e) => setRecord(prev => ({ ...prev, referencia: e.target.value }))}
                                entryMode={ENTRY_MODE.UPPER}
                                ignoreFormState={true}
                                width="150px"
                                disabled={!editable}
                            />
                            {/* Banco asociado */}
                            <CoreSuggest
                                label="Banco"
                                value={record.idban}
                                options={bancos.map((item) => ({
                                    id: item.id,
                                    descripcion: item.nombre ?? item.descripcion ?? '',
                                }))}
                                fieldId="id"
                                displayField="descripcion"
                                filterFields={['descripcion']}
                                onSelect={(value) => {
                                    const idban = String(value ?? '').trim();
                                    const selectedBanco = bancosById.get(idban);
                                    setRecord(prev => ({
                                        ...prev,
                                        idban,
                                        desbco: selectedBanco?.nombre ?? selectedBanco?.descripcion ?? '',
                                    }));
                                }}
                                entryMode={ENTRY_MODE.UPPER}
                                ignoreFormState={true}
                                disabled={!editable}
                                width="260px"
                            />
                            {/* Monto del detalle */}
                            <CoreNumber
                                label="Monto"
                                value={record.monto}
                                onChange={(e) => setRecord(prev => ({ ...prev, monto: e.target.value }))}
                                ignoreFormState={true}
                                disabled={!editable || isEditingRowWithProducts}
                                width="150px"
                            />
                            {/* Accion futura para insertar registro en detalle */}
                            <CoreButton
                                label=""
                                icon={<CgInsertAfterR />}
                                onClick={handleInsertDetalle2}
                                width="50px"
                                color={COLOR_MAP.success}
                                ignoreFormState={true}
                                disabled={!editable}
                            />
                            <CoreButton
                                label=""
                                icon={<BiX size={22} />}
                                onClick={handleCancelDetalle2Edit}
                                width="50px"
                                color={COLOR_MAP.warning}
                                ignoreFormState={true}
                                disabled={!canCancelDetalle2Edit}
                            />
                        </div>
                        <CoreVSep />
                        {/* Grid 2: detalle de instrumentos/bancos */}
                        <CoreGrid
                            columns={gridColumns2}
                            data={gridData2}
                            rowDisplayCount={4}
                            width="250px"
                            editEnabled={editable}
                            onRowEdit={handleEditDetalle2}
                            deleteEnabled={editable}
                            onRowDelete={handleDeleteDetalle2}
                        />
                    </CoreGroup>
                </CoreWindow>
            </div>
            {/* Modales de mantenimiento */}
            <Instrumentos
                open={isInstrumentosModalOpen}
                onClose={(shouldRefresh = false) => {
                    setIsInstrumentosModalOpen(false);
                    if (shouldRefresh) {
                        refreshInstrumentos();
                    }
                }}
            />
            <Bancos
                open={isBancosModalOpen}
                onClose={(shouldRefresh = false) => {
                    setIsBancosModalOpen(false);
                    if (shouldRefresh) {
                        refreshBancos();
                    }
                }}
            />
            <Clientes
                open={isClientesModalOpen}
                onClose={() => {
                    setIsClientesModalOpen(false);
                }}
            />
            <Entradas
                open={isEntradasModalOpen}
                onClose={() => {
                    setIsEntradasModalOpen(false);
                }}
                cabecera={formData}
                editable={editable && formData.cerrado !== '1'}
                cajasOptions={cajasOptions}
                onCabeceraIdAssigned={(nextId) => {
                    const normalizedId = String(nextId ?? '').trim();
                    if (normalizedId === '') {
                        return;
                    }

                    setFormData((previous) => ({
                        ...previous,
                        id: normalizedId,
                    }));
                }}
            />
            {/* Componentes globales de useLazyFetch */}
            <BackdropLoader />
            <ErrorModal />
        </>
    );
};

export default CierreCaja;
