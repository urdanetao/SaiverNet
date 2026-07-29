import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CgInsertAfterR } from 'react-icons/cg';
import { FaRegTrashAlt } from 'react-icons/fa';
import { BiX } from 'react-icons/bi';
import { COLOR_MAP, ENTRY_MODE } from '../../util/constants';
import useLazyFetch from '../../hooks/useLazyFetch/useLazyFetch';
import { useToast } from '../../hooks/Toast';
import {
    CoreButton,
    CoreGrid,
    CoreGroup,
    CoreModal,
    CoreNumber,
    CoreSelect,
    CoreSuggest,
    CoreText,
    CoreVSep,
    CoreWindow,
    showConfirm,
} from '../../components';

const createEmptyContext = () => ({
    idparent: '',
    idrow: '',
    codtarj: '',
    desinst: '',
    referencia: '',
    fecha: '',
    codusua: '',
});

const createEmptyRecord = (context = createEmptyContext()) => ({
    id: '',
    idparent: String(context.idparent ?? ''),
    idrow: String(context.idrow ?? ''),
    codigo: '',
    tipoprecio: '-',
    descrip: '',
    precio: '0.00',
    cantidad: '1',
    monto: '0.00',
});

const createEmptyCliente = () => ({
    idcli: '',
    nombre: '',
});

const getOptionFieldValue = (item, fieldName) => {
    if (!item || typeof item !== 'object' || !fieldName) {
        return undefined;
    }

    if (Object.prototype.hasOwnProperty.call(item, fieldName)) {
        return item[fieldName];
    }

    const normalizedField = String(fieldName).toLowerCase();
    const matchedKey = Object.keys(item).find((key) => String(key).toLowerCase() === normalizedField);
    return matchedKey ? item[matchedKey] : undefined;
};

const normalizeCodtarj = (value) => String(value ?? '').trim().toUpperCase();

const toAmount = (value) => {
    const text = String(value ?? '').replace(/,/g, '');
    const parsed = Number.parseFloat(text);
    if (!Number.isFinite(parsed)) {
        return 0;
    }

    return Math.round(parsed * 100) / 100;
};

const toWholeNumber = (value, fallback = 0) => {
    const parsed = Number.parseInt(String(value ?? ''), 10);
    return Number.isFinite(parsed) ? parsed : fallback;
};

const normalizeClienteId = (value) => {
    const parsed = String(value ?? '').trim();
    if (!/^[0-9]+$/.test(parsed)) {
        return '';
    }

    return parsed;
};

const normalizeTipoPrecio = (value) => {
    const parsed = String(value ?? '').trim();
    if (parsed === '-' || parsed === '1' || parsed === '2' || parsed === '3') {
        return parsed;
    }

    return '1';
};

const normalizeTipoPrecioProducto = (value) => {
    const parsed = normalizeTipoPrecio(value);
    return parsed === '-' ? '1' : parsed;
};

const resolvePreferredPriceIndex = (codtarj) => {
    const match = normalizeCodtarj(codtarj).match(/^(\d+)/);
    const parsed = Number.parseInt(match?.[1] ?? '', 10);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 3) {
        return 1;
    }

    return parsed;
};

const resolveCurrencySuffixOrder = (codtarj) => {
    const normalized = normalizeCodtarj(codtarj);
    const isUsd = normalized.includes('USD');
    const isPesos = normalized.includes('PC') || normalized.includes('COP') || normalized.includes('COL');

    if (isUsd) {
        return ['usd', 'col', 'bs'];
    }

    if (isPesos) {
        return ['col', 'usd', 'bs'];
    }

    return ['bs', 'col', 'usd'];
};

const buildPriceFieldCandidates = (codtarj, priceIndex) => {
    const normalized = normalizeCodtarj(codtarj);
    const wantsIgtf = normalized.includes('IGTF');
    const suffixOrder = resolveCurrencySuffixOrder(normalized);

    const candidates = [];
    suffixOrder.forEach((suffix) => {
        if (wantsIgtf && suffix !== 'bs') {
            candidates.push(`precio${priceIndex}${suffix}igtf`);
        }
        candidates.push(`precio${priceIndex}${suffix}`);
    });

    return candidates;
};

const resolvePriceByCodtarj = (product, codtarj, tipoprecio = '1') => {
    if (!product || typeof product !== 'object') {
        return 0;
    }

    const selectedIndex = Number.parseInt(normalizeTipoPrecioProducto(tipoprecio), 10);
    const preferredIndex = resolvePreferredPriceIndex(codtarj);
    const priceIndexes = [...new Set([selectedIndex, preferredIndex, 1, 2, 3])];

    for (let i = 0; i < priceIndexes.length; i += 1) {
        const candidates = buildPriceFieldCandidates(codtarj, priceIndexes[i]);

        for (let j = 0; j < candidates.length; j += 1) {
            const rawValue = getOptionFieldValue(product, candidates[j]);
            if (rawValue === undefined || rawValue === null || String(rawValue).trim() === '') {
                continue;
            }

            return toAmount(rawValue);
        }
    }

    return 0;
};

const normalizeGridRow = (item, context) => ({
    id: String(item?.id ?? ''),
    idparent: String(item?.idparent ?? context.idparent ?? ''),
    idrow: String(item?.idrow ?? context.idrow ?? ''),
    codigo: String(item?.codigo ?? ''),
    tipoprecio: normalizeTipoPrecio(item?.tipoprecio),
    descrip: String(item?.descrip ?? ''),
    precio: toAmount(item?.precio),
    cantidad: toWholeNumber(item?.cantidad, 0),
    monto: toAmount(item?.monto),
});

const CierreCajaProductos = ({
    open = false,
    onClose,
    row = {},
    cabecera = {},
    editable = false,
    productosOptions = [],
    onDetailStatusChange,
}) => {
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();
    const { showToast } = useToast();
    const fetchDataRef = useRef(fetchData);
    const productSuggestRef = useRef(null);

    useEffect(() => {
        fetchDataRef.current = fetchData;
    }, [fetchData]);

    const detalleContext = useMemo(() => ({
        idparent: String(row?.idparent ?? cabecera?.id ?? '').trim(),
        idrow: String(row?.id ?? '').trim(),
        codtarj: normalizeCodtarj(row?.codtarj ?? ''),
        desinst: String(row?.desinst ?? ''),
        referencia: String(row?.referencia ?? ''),
        fecha: String(cabecera?.fecha ?? ''),
        codusua: String(cabecera?.codusua ?? ''),
    }), [
        row?.idparent,
        row?.id,
        row?.codtarj,
        row?.desinst,
        row?.referencia,
        cabecera?.id,
        cabecera?.fecha,
        cabecera?.codusua,
    ]);

    const [record, setRecord] = useState(() => createEmptyRecord(detalleContext));
    const [gridData, setGridData] = useState([]);
    const [cliente, setCliente] = useState(createEmptyCliente);
    const [clientesOptions, setClientesOptions] = useState([]);
    const [clienteSuggestResetKey, setClienteSuggestResetKey] = useState(0);

    const notifyDetailStatusChange = useCallback((hasDetail, totalDetail = 0) => {
        if (typeof onDetailStatusChange !== 'function') {
            return;
        }

        const rowId = String(detalleContext.idrow ?? '').trim();
        if (rowId === '') {
            return;
        }

        onDetailStatusChange({
            rowId,
            hasDetail: Boolean(hasDetail),
            totalDetail: toAmount(totalDetail),
        });
    }, [onDetailStatusChange, detalleContext.idrow]);

    const clearRecord = (context) => {
        setRecord(createEmptyRecord(context));
        requestAnimationFrame(() => {
            productSuggestRef.current?.focus();
        });
    };

    const productoByCodigo = useMemo(() => {
        const map = new Map();

        if (Array.isArray(productosOptions)) {
            productosOptions.forEach((item) => {
                const key = String(getOptionFieldValue(item, 'codprod') ?? '').trim().toUpperCase();
                if (key !== '') {
                    map.set(key, item);
                }
            });
        }

        return map;
    }, [productosOptions]);

    useEffect(() => {
        if (!open) {
            return undefined;
        }

        let isCancelled = false;

        const loadClientes = async () => {
            const response = await fetchDataRef.current('clientesLoad', {});
            if (isCancelled) {
                return;
            }

            if (!response?.status || !Array.isArray(response.data)) {
                setClientesOptions([]);
                return;
            }

            const rows = response.data.map((item) => ({
                id: String(item?.id ?? ''),
                nombre: String(item?.nombre ?? ''),
            })).filter((item) => item.id !== '' && item.nombre !== '');

            setClientesOptions(rows);
        };

        loadClientes();

        return () => {
            isCancelled = true;
        };
    }, [open]);

    useEffect(() => {
        if (!open) {
            return undefined;
        }

        let isCancelled = false;

        const loadDetalle3 = async () => {
            if (detalleContext.idparent === '' || detalleContext.idrow === '') {
                if (!isCancelled) {
                    setGridData([]);
                    setCliente(createEmptyCliente());
                }
                return;
            }

            const response = await fetchDataRef.current('mySqlCierreCajaDetalle3Load', {
                cabecera: {
                    id: detalleContext.idparent,
                    fecha: detalleContext.fecha,
                    codusua: detalleContext.codusua,
                },
                detalle2: {
                    id: detalleContext.idrow,
                },
            });

            if (isCancelled) {
                return;
            }

            if (!response?.status) {
                setGridData([]);
            } else {
                const rows = Array.isArray(response.data)
                    ? response.data.map((item) => normalizeGridRow(item, detalleContext))
                    : [];

                setGridData(rows);
            }

            const clienteResponse = await fetchDataRef.current('mySqlCierreCajaDetalle3ClienteLoad', {
                cabecera: {
                    id: detalleContext.idparent,
                    fecha: detalleContext.fecha,
                    codusua: detalleContext.codusua,
                },
                detalle2: {
                    id: detalleContext.idrow,
                },
            });

            if (isCancelled) {
                return;
            }

            if (!clienteResponse?.status) {
                setCliente(createEmptyCliente());
                return;
            }

            setCliente({
                idcli: normalizeClienteId(clienteResponse?.data?.idcli),
                nombre: String(clienteResponse?.data?.nombre ?? ''),
            });
        };

        loadDetalle3();

        return () => {
            isCancelled = true;
        };
    }, [
        open,
        detalleContext,
    ]);

    const totalDetalle = useMemo(() => {
        return gridData.reduce((sum, item) => sum + toAmount(item?.monto), 0);
    }, [gridData]);

    const hasLinkedCliente = normalizeClienteId(cliente?.idcli) !== '';

    const persistClienteSelection = useCallback(async (nextClienteId, selectedCliente = null) => {
        if (!editable) {
            return false;
        }

        const normalizedNextId = normalizeClienteId(nextClienteId);
        const currentClienteId = normalizeClienteId(cliente?.idcli);

        if (normalizedNextId === '' && gridData.length > 0) {
            showToast('No puede dejar el cliente en blanco mientras existan productos asociados. Puede cambiarlo por otro cliente.', 'warning');
            return false;
        }

        if (normalizedNextId === currentClienteId) {
            if (normalizedNextId !== '' && selectedCliente) {
                setCliente((previous) => ({
                    ...previous,
                    nombre: String(selectedCliente?.nombre ?? previous?.nombre ?? ''),
                }));
            }

            return true;
        }

        const response = await fetchDataRef.current('mySqlCierreCajaDetalle3ClienteSave', {
            cabecera: {
                id: detalleContext.idparent,
                fecha: detalleContext.fecha,
                codusua: detalleContext.codusua,
            },
            detalle2: {
                id: detalleContext.idrow,
            },
            cliente: {
                idcli: normalizedNextId,
            },
        });

        if (!response?.status) {
            return false;
        }

        setCliente({
            idcli: normalizeClienteId(response?.data?.idcli ?? normalizedNextId),
            nombre: String(response?.data?.nombre ?? selectedCliente?.nombre ?? ''),
        });

        return true;
    }, [
        editable,
        cliente?.idcli,
        gridData.length,
        showToast,
        detalleContext.idparent,
        detalleContext.fecha,
        detalleContext.codusua,
        detalleContext.idrow,
    ]);

    const handleSelectCliente = async (selectedId, selectedRow) => {
        const changed = await persistClienteSelection(selectedId, selectedRow);
        if (!changed) {
            setClienteSuggestResetKey((previous) => previous + 1);
        }
    };

    const handleChangeCliente = async (event) => {
        const nextValue = String(event?.target?.value ?? '').trim();
        if (nextValue !== '') {
            return;
        }

        const changed = await persistClienteSelection('', null);
        if (!changed) {
            setClienteSuggestResetKey((previous) => previous + 1);
        }
    };

    const upsertGridRow = (rows, nextRow) => {
        const nextId = String(nextRow?.id ?? '').trim();
        if (nextId === '') {
            return rows;
        }

        let found = false;
        const updated = rows.map((item) => {
            if (String(item?.id ?? '') !== nextId) {
                return item;
            }

            found = true;
            return nextRow;
        });

        if (!found) {
            updated.push(nextRow);
        }

        return updated;
    };

    const setProductByCode = (codeValue, options = {}) => {
        const { preserveWhenNotFound = false } = options;
        const codigo = String(codeValue ?? '').trim().toUpperCase();
        const selected = productoByCodigo.get(codigo);

        setRecord((previous) => {
            if (codigo === '') {
                const previousWasManual = String(previous?.codigo ?? '').trim() === '';
                const manualMonto = previousWasManual ? String(previous?.monto ?? '0.00') : '0.00';
                const manualPrecio = toAmount(manualMonto).toFixed(2);

                return {
                    ...previous,
                    codigo: '',
                    tipoprecio: '-',
                    descrip: previousWasManual ? String(previous?.descrip ?? '') : '',
                    precio: manualPrecio,
                    cantidad: '1',
                    monto: manualMonto,
                };
            }

            if (!selected) {
                if (preserveWhenNotFound) {
                    return {
                        ...previous,
                        codigo,
                    };
                }

                return {
                    ...previous,
                    codigo,
                    descrip: '',
                    precio: '0.00',
                    monto: '0.00',
                };
            }

            const cantidad = Math.max(0, toWholeNumber(previous.cantidad, 1));
            const tipoprecio = normalizeTipoPrecioProducto(previous.tipoprecio);
            const precio = resolvePriceByCodtarj(selected, detalleContext.codtarj, tipoprecio);
            const monto = toAmount(precio * cantidad);

            return {
                ...previous,
                codigo,
                tipoprecio,
                descrip: selected ? String(getOptionFieldValue(selected, 'descrip') ?? '') : '',
                precio: precio.toFixed(2),
                cantidad: String(cantidad),
                monto: monto.toFixed(2),
            };
        });
    };

    const handleChangeTipoPrecio = (event) => {
        const nextTipoPrecio = normalizeTipoPrecioProducto(event?.target?.value);

        setRecord((previous) => {
            const codigo = String(previous.codigo ?? '').trim().toUpperCase();
            if (codigo === '') {
                return previous;
            }

            const selected = productoByCodigo.get(codigo);
            const cantidad = Math.max(0, toWholeNumber(previous.cantidad, 1));
            const precio = selected
                ? resolvePriceByCodtarj(selected, detalleContext.codtarj, nextTipoPrecio)
                : toAmount(previous.precio);
            const monto = toAmount(precio * cantidad);

            return {
                ...previous,
                tipoprecio: nextTipoPrecio,
                precio: precio.toFixed(2),
                monto: monto.toFixed(2),
            };
        });
    };

    const handleChangeCantidad = (event) => {
        const nextCantidad = Math.max(0, toWholeNumber(event?.target?.value, 0));

        setRecord((previous) => {
            const codigo = String(previous.codigo ?? '').trim().toUpperCase();
            if (codigo === '') {
                return {
                    ...previous,
                    cantidad: '1',
                };
            }

            const precio = toAmount(previous.precio);
            const monto = toAmount(precio * nextCantidad);

            return {
                ...previous,
                cantidad: String(nextCantidad),
                monto: monto.toFixed(2),
            };
        });
    };

    const handleSaveDetalle3 = async () => {
        if (!editable) {
            return;
        }

        if (!hasLinkedCliente) {
            showToast('Debe seleccionar un cliente antes de agregar productos.', 'warning');
            return;
        }

        const idparent = String(detalleContext.idparent ?? '').trim();
        const idrow = String(detalleContext.idrow ?? '').trim();
        const codigo = String(record.codigo ?? '').trim().toUpperCase();
        const isManualMode = codigo === '';
        const tipoprecio = isManualMode ? '-' : normalizeTipoPrecioProducto(record.tipoprecio);
        const descrip = String(record.descrip ?? '').trim();
        const cantidad = isManualMode
            ? 1
            : Math.max(0, toWholeNumber(record.cantidad, 0));
        const monto = isManualMode
            ? toAmount(record.monto)
            : toAmount(toAmount(record.precio) * cantidad);
        const precio = isManualMode
            ? monto
            : toAmount(record.precio);

        if (idparent === '' || idrow === '' || descrip === '' || precio <= 0 || cantidad <= 0 || monto <= 0) {
            return;
        }

        if (!isManualMode && codigo === '') {
            return;
        }

        const response = await fetchDataRef.current('mySqlCierreCajaDetalle3Save', {
            cabecera: {
                id: idparent,
                fecha: detalleContext.fecha,
                codusua: detalleContext.codusua,
            },
            detalle2: {
                id: idrow,
            },
            detalle3: {
                id: String(record.id ?? '').trim(),
                codigo,
                tipoprecio,
                descrip,
                precio,
                cantidad,
                monto,
            },
        });

        if (!response?.status) {
            return;
        }

        const savedId = String(response?.data?.id ?? record.id ?? '').trim();
        const nextRow = {
            id: savedId,
            idparent,
            idrow,
            codigo,
            tipoprecio,
            descrip,
            precio,
            cantidad,
            monto,
        };

        setGridData((previous) => upsertGridRow(previous, nextRow));
        clearRecord(detalleContext);
    };

    const handleCancelDetalle3Edit = () => {
        if (!editable) {
            return;
        }

        clearRecord(detalleContext);
    };

    const handleChangeManualDescripcion = (event) => {
        const nextValue = event?.target?.value ?? '';

        setRecord((previous) => {
            const codigo = String(previous?.codigo ?? '').trim();
            if (codigo !== '') {
                return previous;
            }

            return {
                ...previous,
                descrip: nextValue,
            };
        });
    };

    const handleChangeMonto = (event) => {
        const nextMontoRaw = event?.target?.value ?? '0.00';

        setRecord((previous) => {
            const codigo = String(previous?.codigo ?? '').trim();
            if (codigo === '') {
                const nextMonto = toAmount(nextMontoRaw);

                return {
                    ...previous,
                    monto: nextMontoRaw,
                    precio: nextMonto.toFixed(2),
                    cantidad: '1',
                };
            }

            return {
                ...previous,
                monto: nextMontoRaw,
            };
        });
    };

    const handleEditRow = ({ row: selectedRow }) => {
        if (!editable || !selectedRow) {
            return;
        }

        const nextCodigo = String(selectedRow?.codigo ?? '').trim().toUpperCase();
        const isManualMode = nextCodigo === '';
        const nextMonto = toAmount(selectedRow?.monto);
        const nextCantidad = isManualMode
            ? 1
            : Math.max(0, toWholeNumber(selectedRow?.cantidad, 0));
        const nextPrecio = isManualMode
            ? nextMonto
            : toAmount(selectedRow?.precio);

        setRecord({
            id: String(selectedRow?.id ?? ''),
            idparent: String(selectedRow?.idparent ?? detalleContext.idparent ?? ''),
            idrow: String(selectedRow?.idrow ?? detalleContext.idrow ?? ''),
            codigo: nextCodigo,
            tipoprecio: isManualMode ? '-' : normalizeTipoPrecioProducto(selectedRow?.tipoprecio),
            descrip: String(selectedRow?.descrip ?? ''),
            precio: nextPrecio.toFixed(2),
            cantidad: String(nextCantidad),
            monto: nextMonto.toFixed(2),
        });

        requestAnimationFrame(() => {
            productSuggestRef.current?.focus();
        });
    };

    const executeDeleteRow = async ({ row: selectedRow, rowIndex }) => {
        const rowId = String(selectedRow?.id ?? '').trim();
        if (rowId === '') {
            return;
        }

        const response = await fetchDataRef.current('mySqlCierreCajaDetalle3Delete', {
            cabecera: {
                id: detalleContext.idparent,
                fecha: detalleContext.fecha,
                codusua: detalleContext.codusua,
            },
            detalle2: {
                id: detalleContext.idrow,
            },
            detalle3: {
                id: rowId,
            },
        });

        if (!response?.status) {
            return;
        }

        setGridData((previous) => {
            const filteredById = previous.filter((item) => String(item?.id ?? '') !== rowId);

            if (filteredById.length === previous.length && typeof rowIndex === 'number') {
                return previous.filter((_, index) => index !== rowIndex);
            }

            return filteredById;
        });

        if (String(record.id ?? '') === rowId) {
            clearRecord(detalleContext);
        }
    };

    const handleDeleteRow = ({ row: selectedRow, rowIndex }) => {
        if (!editable || !selectedRow) {
            return;
        }

        showConfirm({
            icon: <FaRegTrashAlt size={16} />,
            text: selectedRow?.descrip
                ? `Se eliminara el producto ${selectedRow.descrip}. Desea continuar?`
                : 'Se eliminara el registro seleccionado. Desea continuar?',
            okLabel: 'Eliminar',
            cancelLabel: 'Cancelar',
            color: COLOR_MAP.error,
            okAction: () => executeDeleteRow({ row: selectedRow, rowIndex }),
        });
    };

    const gridColumns = useMemo(() => ([
        { label: 'ID', fieldName: 'id', type: 'string', width: '70px', hidden: true },
        { label: 'IDPARENT', fieldName: 'idparent', type: 'string', width: '90px', hidden: true },
        { label: 'IDROW', fieldName: 'idrow', type: 'string', width: '90px', hidden: true },
        { label: 'CODIGO', fieldName: 'codigo', type: 'string', width: '130px' },
        { label: 'DESCRIPCION', fieldName: 'descrip', type: 'string', width: '500px' },
        { label: 'T. PRECIO', fieldName: 'tipoprecio', type: 'string', width: '90px', align: 'center' },
        { label: 'PRECIO', fieldName: 'precio', type: 'number', width: '130px', align: 'right' },
        { label: 'CANTIDAD', fieldName: 'cantidad', type: 'number', width: '120px', align: 'right' },
        { label: 'MONTO', fieldName: 'monto', type: 'number', width: '130px', align: 'right' },
    ]), []);

    const tipoPrecioOptions = [
        { value: '-', label: '-' },
        { value: '1', label: 'Precio 1' },
        { value: '2', label: 'Precio 2' },
        { value: '3', label: 'Precio 3' },
    ];

    const isEditingDetalle3Row = String(record?.id ?? '').trim() !== '';
    const isManualDetalle3Mode = String(record?.codigo ?? '').trim() === '';
    const canCancelDetalle3Edit = editable && isEditingDetalle3Row;

    const closeModal = () => {
        // En modo solo lectura (documento cerrado) no debe propagar cambios al padre.
        if (editable) {
            notifyDetailStatusChange(gridData.length > 0, totalDetalle);
        }

        if (typeof onClose === 'function') {
            onClose();
        }
    };

    return (
        <>
            <CoreModal
                open={open}
                onClose={closeModal}
                closeOnOverlayClick={false}
                closeOnEscape={true}
                ariaLabel="Productos del Detalle"
            >
                <CoreWindow title="Productos del Detalle" color={COLOR_MAP.info} >
                    <CoreGroup label="Detalle Seleccionado">
                        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
                            <CoreText label="Id" value={record.id} width="120px" visible={false} />
                            <CoreText label="IdParent" value={record.idparent} width="120px" visible={false} />
                            <CoreText label="IdRow" value={record.idrow} width="120px" visible={false} />

                            <CoreText
                                label="Instrumento"
                                value={detalleContext.desinst}
                                width="270px"
                                disabled={true}
                                ignoreFormState={true}
                            />
                            <CoreText
                                label="Referencia"
                                value={detalleContext.referencia}
                                width="190px"
                                disabled={true}
                                ignoreFormState={true}
                            />
                            <CoreText
                                label="CodTarj"
                                value={detalleContext.codtarj}
                                width="110px"
                                disabled={true}
                                ignoreFormState={true}
                            />
                            <CoreNumber
                                label="Total"
                                value={totalDetalle}
                                width="160px"
                                decimals={2}
                                disabled={true}
                                ignoreFormState={true}
                                inputStyle={{
                                    color: '#000000',
                                    fontWeight: 600,
                                }}
                            />
                        </div>
                    </CoreGroup>

                    <CoreVSep />

                    <CoreGroup label="Productos Relacionados">
                        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
                            <CoreSuggest
                                key={`cliente-suggest-${clienteSuggestResetKey}`}
                                label="Cliente"
                                value={cliente.idcli}
                                options={clientesOptions}
                                fieldId="id"
                                displayField="nombre"
                                filterFields="nombre,id"
                                entryMode={ENTRY_MODE.UPPER}
                                onSelect={handleSelectCliente}
                                onChange={handleChangeCliente}
                                ignoreFormState={true}
                                disabled={!editable}
                                width="380px"
                            />
                        </div>

                        <CoreVSep />

                        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
                            <CoreSuggest
                                ref={productSuggestRef}
                                label="Codigo"
                                value={record.codigo}
                                options={productosOptions}
                                fieldId="codprod"
                                displayField="codprod"
                                listDisplayField="descrip"
                                listDisplayWidth="400px"
                                filterFields="descrip,codprod,codbarra"
                                entryMode={ENTRY_MODE.UPPER}
                                onSelect={(selectedCode) => setProductByCode(selectedCode)}
                                onChange={(event) => setProductByCode(event?.target?.value ?? '', { preserveWhenNotFound: true })}
                                onEnter={() => false}
                                ignoreFormState={true}
                                disabled={!editable || !hasLinkedCliente}
                                width="150px"
                            />
                            <CoreText
                                label="Descripcion"
                                value={record.descrip}
                                onChange={handleChangeManualDescripcion}
                                entryMode={ENTRY_MODE.UPPER}
                                ignoreFormState={true}
                                disabled={!editable || !hasLinkedCliente || !isManualDetalle3Mode}
                                width="320px"
                            />
                            <CoreSelect
                                label="T. Precio"
                                value={record.tipoprecio}
                                onChange={handleChangeTipoPrecio}
                                options={tipoPrecioOptions}
                                ignoreFormState={true}
                                disabled={!editable || !hasLinkedCliente || isManualDetalle3Mode}
                                width="120px"
                            />
                            <CoreNumber
                                label="Precio"
                                value={record.precio}
                                onChange={(event) => setRecord((prev) => ({
                                    ...prev,
                                    precio: event?.target?.value ?? '0.00',
                                }))}
                                decimals={2}
                                ignoreFormState={true}
                                disabled={true}
                                width="120px"
                            />
                            <CoreNumber
                                label="Cantidad"
                                value={record.cantidad}
                                onChange={handleChangeCantidad}
                                decimals={0}
                                ignoreFormState={true}
                                disabled={!editable || !hasLinkedCliente || isManualDetalle3Mode}
                                width="110px"
                            />
                            <CoreNumber
                                label="Monto"
                                value={record.monto}
                                onChange={handleChangeMonto}
                                decimals={2}
                                ignoreFormState={true}
                                disabled={!editable || !hasLinkedCliente || !isManualDetalle3Mode}
                                width="140px"
                            />
                            <CoreButton
                                label=""
                                icon={<CgInsertAfterR />}
                                onClick={handleSaveDetalle3}
                                color={COLOR_MAP.success}
                                ignoreFormState={true}
                                disabled={!editable || !hasLinkedCliente}
                                width="50px"
                            />
                            <CoreButton
                                label=""
                                icon={<BiX />}
                                onClick={handleCancelDetalle3Edit}
                                color={COLOR_MAP.warning}
                                ignoreFormState={true}
                                disabled={!canCancelDetalle3Edit}
                                width="50px"
                            />
                        </div>

                        <CoreVSep />

                        <CoreGrid
                            columns={gridColumns}
                            data={gridData}
                            rowDisplayCount={5}
                            editEnabled={editable}
                            onRowEdit={handleEditRow}
                            deleteEnabled={editable}
                            onRowDelete={handleDeleteRow}
                            disabled={false}
                        />
                    </CoreGroup>

                    <CoreVSep />

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                        <CoreButton
                            label="Cerrar"
                            onClick={closeModal}
                            color={COLOR_MAP.info}
                            ignoreFormState={true}
                        />
                    </div>
                </CoreWindow>
            </CoreModal>

            <BackdropLoader />
            <ErrorModal />
        </>
    );
};

export default CierreCajaProductos;
