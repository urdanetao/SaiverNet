import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CgInsertAfterR } from 'react-icons/cg';
import { FaRegTrashAlt } from 'react-icons/fa';
import { BiX } from 'react-icons/bi';
import { COLOR_MAP, ENTRY_MODE } from '../../util/constants';
import useLazyFetch from '../../hooks/useLazyFetch/useLazyFetch';
import {
    CoreButton,
    CoreDate,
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
import { useToast } from '../../hooks/Toast';

const createEmptyRecord = (cabecera = {}) => ({
    id: '',
    idparent: String(cabecera?.id ?? '').trim(),
    idcli: '',
    nomcli: '',
    codtarj: '',
    descrip: '',
    monto: '0.00',
});

const normalizeClienteId = (value) => {
    const parsed = String(value ?? '').trim();
    if (!/^[0-9]+$/.test(parsed)) {
        return '';
    }

    return parsed;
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

const normalizeGridRow = (item, idparentFallback = '') => ({
    id: String(item?.id ?? ''),
    idparent: String(item?.idparent ?? idparentFallback ?? ''),
    idcli: normalizeClienteId(item?.idcli),
    nomcli: String(item?.nomcli ?? item?.nombre ?? ''),
    codtarj: normalizeCodtarj(item?.codtarj),
    descrip: String(item?.descrip ?? ''),
    monto: toAmount(item?.monto),
});

const upsertGridRow = (rows, nextRow) => {
    const nextId = String(nextRow?.id ?? '').trim();
    if (nextId === '') {
        return rows;
    }

    let found = false;
    const updatedRows = rows.map((item) => {
        if (String(item?.id ?? '').trim() !== nextId) {
            return item;
        }

        found = true;
        return nextRow;
    });

    if (!found) {
        updatedRows.push(nextRow);
    }

    return updatedRows;
};

const Entradas = ({
    open = false,
    onClose,
    cabecera = {},
    editable = false,
    cajasOptions = [],
    onCabeceraIdAssigned,
}) => {
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();
    const { showToast } = useToast();
    const fetchDataRef = useRef(fetchData);

    useEffect(() => {
        fetchDataRef.current = fetchData;
    }, [fetchData]);

    const [record, setRecord] = useState(() => createEmptyRecord(cabecera));
    const [gridData, setGridData] = useState([]);
    const [clientesOptions, setClientesOptions] = useState([]);
    const [mediosPagoOptions, setMediosPagoOptions] = useState([]);
    const [clienteSuggestResetKey, setClienteSuggestResetKey] = useState(0);

    const resetRecord = useCallback((nextIdParent = '') => {
        const idparent = String(nextIdParent ?? '').trim() !== ''
            ? String(nextIdParent ?? '').trim()
            : String(cabecera?.id ?? '').trim();

        setRecord(createEmptyRecord({ id: idparent }));
    }, [cabecera?.id]);

    useEffect(() => {
        if (!open) {
            setRecord(createEmptyRecord(cabecera));
            setGridData([]);
            return;
        }

        resetRecord();
    }, [open, cabecera, resetRecord]);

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

            const rows = response.data
                .map((item) => ({
                    id: String(item?.id ?? ''),
                    nombre: String(item?.nombre ?? ''),
                }))
                .filter((item) => item.id !== '' && item.nombre !== '');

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

        const loadMediosPago = async () => {
            const response = await fetchDataRef.current('saintLoadMediosPago', {});
            if (isCancelled) {
                return;
            }

            if (!response?.status || !Array.isArray(response.data)) {
                setMediosPagoOptions([]);
                return;
            }

            const unique = new Map();

            response.data.forEach((item) => {
                const value = normalizeCodtarj(item?.codtarj);
                if (value === '' || unique.has(value)) {
                    return;
                }

                unique.set(value, { value, label: value });
            });

            setMediosPagoOptions(Array.from(unique.values()));
        };

        loadMediosPago();

        return () => {
            isCancelled = true;
        };
    }, [open]);

    useEffect(() => {
        if (!open) {
            return undefined;
        }

        let isCancelled = false;

        const loadEntradas = async () => {
            const fecha = String(cabecera?.fecha ?? '').trim();
            const codusua = String(cabecera?.codusua ?? '').trim();

            if (fecha === '' || codusua === '') {
                if (!isCancelled) {
                    setGridData([]);
                }
                return;
            }

            const response = await fetchDataRef.current('mySqlCierreCajaEntradasLoad', {
                cabecera: {
                    id: String(cabecera?.id ?? '').trim(),
                    fecha,
                    codusua,
                },
            });

            if (isCancelled) {
                return;
            }

            if (!response?.status || !Array.isArray(response.data)) {
                setGridData([]);
                return;
            }

            setGridData(response.data.map((item) => normalizeGridRow(item, cabecera?.id)));
        };

        loadEntradas();

        return () => {
            isCancelled = true;
        };
    }, [open, cabecera]);

    const resolvedCodtarjOptions = useMemo(() => {
        const source = Array.isArray(mediosPagoOptions) && mediosPagoOptions.length > 0
            ? mediosPagoOptions
            : gridData.map((item) => ({ value: item?.codtarj, label: item?.codtarj }));

        const unique = new Map();

        source.forEach((item) => {
            const value = normalizeCodtarj(item?.value ?? item?.codtarj ?? item);
            if (value === '' || unique.has(value)) {
                return;
            }

            const label = String(item?.label ?? value);
            unique.set(value, { value, label });
        });

        return Array.from(unique.values());
    }, [mediosPagoOptions, gridData]);

    const cajaDisplayValue = useMemo(() => {
        const selectedValue = String(cabecera?.codusua ?? '').trim();
        if (selectedValue === '') {
            return '';
        }

        const match = cajasOptions.find((item) => String(item?.value ?? '').trim() === selectedValue);
        return String(match?.label ?? selectedValue);
    }, [cajasOptions, cabecera?.codusua]);

    const handleSelectCliente = (selectedId, selectedRow) => {
        const idcli = normalizeClienteId(selectedId);

        setRecord((previous) => ({
            ...previous,
            idcli,
            nomcli: idcli !== ''
                ? String(selectedRow?.nombre ?? previous?.nomcli ?? '')
                : '',
        }));
    };

    const handleChangeCliente = (event) => {
        const rawValue = String(event?.target?.value ?? '').trim();
        const idcli = normalizeClienteId(rawValue);
        const selectedCliente = clientesOptions.find((item) => String(item?.id ?? '') === idcli);

        setRecord((previous) => ({
            ...previous,
            idcli,
            nomcli: idcli === ''
                ? ''
                : String(selectedCliente?.nombre ?? (idcli === previous?.idcli ? previous?.nomcli ?? '' : '')),
        }));
    };

    const handleSaveEntrada = async () => {
        if (!editable) {
            return;
        }

        const fecha = String(cabecera?.fecha ?? '').trim();
        const codusua = String(cabecera?.codusua ?? '').trim();
        const idcli = normalizeClienteId(record?.idcli);
        const nomcli = String(record?.nomcli ?? '').trim();
        const codtarj = normalizeCodtarj(record?.codtarj);
        const descrip = String(record?.descrip ?? '').trim();
        const monto = toAmount(record?.monto);

        if (fecha === '' || codusua === '') {
            showToast('Debe indicar la fecha y la caja del cierre.', 'warning');
            return;
        }

        if (idcli === '') {
            showToast('Debe seleccionar un cliente.', 'warning');
            return;
        }

        if (codtarj === '') {
            showToast('Debe indicar el medio de pago.', 'warning');
            return;
        }

        if (descrip === '') {
            showToast('Debe indicar la descripcion.', 'warning');
            return;
        }

        if (monto <= 0) {
            showToast('Debe indicar un monto mayor a cero.', 'warning');
            return;
        }

        const response = await fetchDataRef.current('mySqlCierreCajaEntradasSave', {
            cabecera: {
                id: String(cabecera?.id ?? '').trim(),
                fecha,
                codusua,
                cerrado: String(cabecera?.cerrado ?? '').trim(),
            },
            entrada: {
                id: String(record?.id ?? '').trim(),
                idcli,
                nomcli,
                codtarj,
                descrip,
                monto,
            },
        });

        if (!response?.status) {
            return;
        }

        const idparent = String(response?.data?.idparent ?? cabecera?.id ?? '').trim();
        const nextRow = normalizeGridRow({
            ...response?.data,
            idcli,
            codtarj,
            descrip,
            monto,
            nomcli: String(response?.data?.nomcli ?? response?.data?.nombre ?? record?.nomcli ?? ''),
        }, idparent);

        setGridData((previous) => upsertGridRow(previous, nextRow));

        if (typeof onCabeceraIdAssigned === 'function' && idparent !== '') {
            onCabeceraIdAssigned(idparent);
        }

        resetRecord(idparent);
        setClienteSuggestResetKey((previous) => previous + 1);
    };

    const handleCancelEdit = () => {
        if (!editable) {
            return;
        }

        resetRecord();
        setClienteSuggestResetKey((previous) => previous + 1);
    };

    const handleEditRow = ({ row }) => {
        if (!editable || !row) {
            return;
        }

        setRecord({
            id: String(row?.id ?? ''),
            idparent: String(row?.idparent ?? cabecera?.id ?? ''),
            idcli: normalizeClienteId(row?.idcli),
            nomcli: String(row?.nomcli ?? row?.nombre ?? ''),
            codtarj: normalizeCodtarj(row?.codtarj),
            descrip: String(row?.descrip ?? ''),
            monto: toAmount(row?.monto).toFixed(2),
        });
    };

    const executeDeleteRow = async ({ row, rowIndex }) => {
        const rowId = String(row?.id ?? '').trim();
        if (rowId === '') {
            return;
        }

        const response = await fetchDataRef.current('mySqlCierreCajaEntradasDelete', {
            cabecera: {
                id: String(cabecera?.id ?? '').trim(),
                fecha: String(cabecera?.fecha ?? '').trim(),
                codusua: String(cabecera?.codusua ?? '').trim(),
            },
            entrada: {
                id: rowId,
            },
        });

        if (!response?.status) {
            return;
        }

        setGridData((previous) => {
            const filtered = previous.filter((item) => String(item?.id ?? '').trim() !== rowId);
            if (filtered.length === previous.length && typeof rowIndex === 'number') {
                return previous.filter((_, index) => index !== rowIndex);
            }

            return filtered;
        });

        if (String(record?.id ?? '').trim() === rowId) {
            resetRecord();
            setClienteSuggestResetKey((previous) => previous + 1);
        }
    };

    const handleDeleteRow = ({ row, rowIndex }) => {
        if (!editable || !row) {
            return;
        }

        showConfirm({
            icon: <FaRegTrashAlt size={16} />,
            text: row?.descrip
                ? `Se eliminara la entrada ${row.descrip}. Desea continuar?`
                : 'Se eliminara el registro seleccionado. Desea continuar?',
            okLabel: 'Eliminar',
            cancelLabel: 'Cancelar',
            color: COLOR_MAP.error,
            okAction: () => executeDeleteRow({ row, rowIndex }),
        });
    };

    const gridColumns = useMemo(() => ([
        { label: 'ID', fieldName: 'id', type: 'string', width: '70px', hidden: true },
        { label: 'IDPARENT', fieldName: 'idparent', type: 'string', width: '90px', hidden: true },
        { label: 'IDCLI', fieldName: 'idcli', type: 'string', width: '90px', hidden: true },
        { label: 'CLIENTE', fieldName: 'nomcli', type: 'string', width: '280px' },
        { label: 'CODTARJ', fieldName: 'codtarj', type: 'string', width: '95px' },
        { label: 'DESCRIPCION', fieldName: 'descrip', type: 'string', width: '340px' },
        { label: 'MONTO', fieldName: 'monto', type: 'number', width: '140px', align: 'right' },
    ]), []);

    const resumenGridColumns = useMemo(() => ([
        { label: 'MEDIO', fieldName: 'codtarj', type: 'string', width: '110px' },
        { label: 'TOTAL', fieldName: 'total', type: 'number', width: '140px', align: 'right' },
    ]), []);

    const resumenGridData = useMemo(() => {
        const totalsByCodtarj = new Map();

        gridData.forEach((item) => {
            const codtarj = normalizeCodtarj(item?.codtarj);
            if (codtarj === '') {
                return;
            }

            const currentTotal = totalsByCodtarj.get(codtarj) ?? 0;
            totalsByCodtarj.set(codtarj, toAmount(currentTotal + toAmount(item?.monto)));
        });

        return Array.from(totalsByCodtarj.entries()).map(([codtarj, total]) => ({
            codtarj,
            total,
        }));
    }, [gridData]);

    const isEditingRow = String(record?.id ?? '').trim() !== '';
    const canCancelEdit = editable && isEditingRow;

    const closeModal = () => {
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
                ariaLabel="Entradas"
            >
                <CoreWindow title="Entradas" color={COLOR_MAP.info}>
                    <CoreGroup label="Datos del Cierre">
                        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
                            <CoreDate
                                label="Fecha"
                                value={String(cabecera?.fecha ?? '')}
                                ignoreFormState={true}
                                disabled={true}
                                width="180px"
                            />
                            <CoreText
                                label="Caja"
                                value={cajaDisplayValue}
                                ignoreFormState={true}
                                disabled={true}
                                width="170px"
                            />
                        </div>
                    </CoreGroup>

                    <CoreVSep />

                    <CoreGroup label="Registro de Entradas">
                        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
                            <CoreText label="Id" value={record.id} width="110px" visible={false} />
                            <CoreText label="IdParent" value={record.idparent} width="110px" visible={false} />
                            <CoreText label="Cliente" value={record.nomcli} width="120px" visible={false} />

                            <CoreSuggest
                                key={`entradas-cliente-suggest-${clienteSuggestResetKey}`}
                                label="Cliente"
                                value={record.idcli}
                                options={clientesOptions}
                                fieldId="id"
                                displayField="nombre"
                                filterFields="nombre,id"
                                entryMode={ENTRY_MODE.UPPER}
                                onSelect={handleSelectCliente}
                                onChange={handleChangeCliente}
                                ignoreFormState={true}
                                disabled={!editable}
                                width="300px"
                            />
                            <CoreSelect
                                label="Medio"
                                value={record.codtarj}
                                options={resolvedCodtarjOptions}
                                onChange={(event) => setRecord((previous) => ({
                                    ...previous,
                                    codtarj: normalizeCodtarj(event?.target?.value),
                                }))}
                                ignoreFormState={true}
                                disabled={!editable}
                                width="150px"
                            />
                            <CoreText
                                label="Descripcion"
                                value={record.descrip}
                                onChange={(event) => setRecord((previous) => ({
                                    ...previous,
                                    descrip: event?.target?.value ?? '',
                                }))}
                                entryMode={ENTRY_MODE.UPPER}
                                ignoreFormState={true}
                                disabled={!editable}
                                width="410px"
                            />
                            <CoreNumber
                                label="Monto"
                                value={record.monto}
                                onChange={(event) => setRecord((previous) => ({
                                    ...previous,
                                    monto: event?.target?.value ?? '0.00',
                                }))}
                                decimals={2}
                                ignoreFormState={true}
                                disabled={!editable}
                                width="160px"
                            />
                            <CoreButton
                                label=""
                                icon={<CgInsertAfterR />}
                                onClick={handleSaveEntrada}
                                color={COLOR_MAP.success}
                                ignoreFormState={true}
                                disabled={!editable}
                                width="50px"
                            />
                            <CoreButton
                                label=""
                                icon={<BiX />}
                                onClick={handleCancelEdit}
                                color={COLOR_MAP.warning}
                                ignoreFormState={true}
                                disabled={!canCancelEdit}
                                width="50px"
                            />
                        </div>

                        <CoreVSep />

                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', flexWrap: 'wrap' }}>
                            <CoreGrid
                                columns={gridColumns}
                                data={gridData}
                                rowDisplayCount={6}
                                editEnabled={editable}
                                onRowEdit={handleEditRow}
                                deleteEnabled={editable}
                                onRowDelete={handleDeleteRow}
                                disabled={false}
                            />
                            <CoreGrid
                                columns={resumenGridColumns}
                                data={resumenGridData}
                                rowDisplayCount={6}
                                editEnabled={false}
                                deleteEnabled={false}
                                disabled={false}
                            />
                        </div>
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

export default Entradas;
