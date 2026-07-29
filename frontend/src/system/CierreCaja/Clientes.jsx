import { useEffect, useMemo, useRef, useState } from 'react';
import { BiSave, BiX } from 'react-icons/bi';
import { IoMdAdd } from 'react-icons/io';
import { FaRegEdit, FaRegTrashAlt, FaUsers } from 'react-icons/fa';
import { IoExitOutline, IoSearch } from 'react-icons/io5';
import { COLOR_MAP, ENTRY_MODE, FORMSTATE } from '../../util/constants';
import useLazyFetch from '../../hooks/useLazyFetch/useLazyFetch';
import {
    CoreGroup,
    CoreModal,
    CoreSearch,
    CoreText,
    CoreToggle,
    CoreVSep,
    CoreWindowForm,
    showConfirm,
} from '../../components';

const normalizeEspValue = (rawValue) => {
    if (rawValue === '1' || rawValue === 1 || rawValue === true || rawValue === 'true') {
        return '1';
    }

    return '0';
};

const createInitialFormData = () => ({
    id: '',
    nombre: '',
    esp: '0',
});

const Clientes = ({ open = false, onClose }) => {
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();
    const [formData, setFormData] = useState(createInitialFormData);
    const backupData = useRef({});
    const [formState, setFormState] = useState(FORMSTATE.NOSHOW);
    const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);

    const searchColumns = useMemo(() => ([
        {
            title: 'ID',
            field: 'id',
            align: 'right',
            width: '80px',
            hidden: false,
        },
        {
            title: 'NOMBRE',
            field: 'nombre',
            align: 'left',
            width: '380px',
            hidden: false,
        },
        {
            title: 'ESP',
            field: 'esp',
            align: 'center',
            width: '90px',
            hidden: false,
        },
    ]), []);

    useEffect(() => {
        if (open) {
            setFormData(createInitialFormData());
            setFormState(FORMSTATE.NOSHOW);
            setIsSearchModalOpen(false);
        }
    }, [open]);

    const closeModal = () => {
        if (typeof onClose === 'function') {
            onClose();
        }
    };

    const handleNew = () => {
        backupData.current = formData;
        setFormData(createInitialFormData());
        setFormState(FORMSTATE.EDITING);
    };

    const handleEdit = () => {
        backupData.current = formData;
        setFormState(FORMSTATE.EDITING);
    };

    const handleSave = async () => {
        const params = {
            ...formData,
            esp: normalizeEspValue(formData.esp),
        };

        const response = await fetchData('clientesSave', params);
        if (response?.status !== true) {
            return;
        }

        setFormData((previous) => ({
            ...previous,
            ...response.data,
            esp: normalizeEspValue(previous.esp),
        }));
        setFormState(FORMSTATE.SHOWING);
    };

    const handleCancel = () => {
        setFormData({
            ...backupData.current,
            esp: normalizeEspValue(backupData.current?.esp),
        });
        setFormState(backupData.current.id === '' ? FORMSTATE.NOSHOW : FORMSTATE.SHOWING);
    };

    const executeDelete = async () => {
        const params = formData;
        const response = await fetchData('clientesDelete', params);
        if (response?.status !== true) {
            return;
        }

        setFormData(createInitialFormData());
        setFormState(FORMSTATE.NOSHOW);
    };

    const handleDelete = () => {
        if (String(formData?.id ?? '').trim() === '') {
            return;
        }

        showConfirm({
            icon: <FaRegTrashAlt size={16} />,
            text: formData?.nombre
                ? `Se eliminara el cliente ${formData.nombre}. Desea continuar?`
                : 'Se eliminara el cliente seleccionado. Desea continuar?',
            okLabel: 'Eliminar',
            cancelLabel: 'Cancelar',
            okAction: executeDelete,
            color: COLOR_MAP.error,
        });
    };

    const handleSearch = () => {
        setIsSearchModalOpen(true);
    };

    const handleSearchSelect = (selectedId, selectedRow) => {
        if (!selectedRow) {
            return;
        }

        const nextFormData = {
            id: selectedId ?? selectedRow.id ?? '',
            nombre: selectedRow.nombre ?? selectedRow.descripcion ?? '',
            esp: normalizeEspValue(selectedRow.esp),
        };

        setFormData(nextFormData);
        backupData.current = nextFormData;
        setFormState(FORMSTATE.SHOWING);
        setIsSearchModalOpen(false);
    };

    const actionButtons = [
        {
            key: 'new',
            label: 'Nuevo',
            icon: <IoMdAdd size={22} />,
            disabled: formState === FORMSTATE.EDITING,
            onClick: handleNew,
        },
        {
            key: 'edit',
            label: 'Editar',
            icon: <FaRegEdit size={18} />,
            disabled: formState !== FORMSTATE.SHOWING,
            onClick: handleEdit,
        },
        {
            key: 'save',
            label: 'Guardar',
            icon: <BiSave size={20} />,
            disabled: formState !== FORMSTATE.EDITING,
            onClick: handleSave,
        },
        {
            key: 'cancel',
            label: 'Cancelar',
            icon: <BiX size={24} />,
            disabled: formState !== FORMSTATE.EDITING,
            onClick: handleCancel,
        },
        {
            key: 'delete',
            label: 'Eliminar',
            icon: <FaRegTrashAlt size={16} />,
            disabled: formState !== FORMSTATE.SHOWING,
            onClick: handleDelete,
        },
        {
            key: 'search',
            label: 'Buscar',
            icon: <IoSearch size={20} />,
            disabled: formState === FORMSTATE.EDITING,
            onClick: handleSearch,
        },
        {
            key: 'exit',
            label: 'Salir',
            icon: <IoExitOutline size={20} />,
            disabled: formState === FORMSTATE.EDITING,
            onClick: closeModal,
        },
    ];

    return (
        <>
            <CoreModal
                open={open}
                onClose={closeModal}
                closeOnOverlayClick={false}
                closeOnEscape={false}
                ariaLabel="Clientes"
            >
                <CoreWindowForm
                    icon={<FaUsers size={20} />}
                    title="Catalogo de Clientes"
                    color={COLOR_MAP.notify}
                    buttons={actionButtons}
                >
                    <CoreGroup label="Clientes">
                        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '10px' }}>
                            <CoreText
                                label="Id"
                                value={formData.id}
                                width="120px"
                                visible={false}
                            />
                            <CoreText
                                label="Nombre"
                                value={formData.nombre}
                                onChange={(event) => setFormData((prev) => ({
                                    ...prev,
                                    nombre: event?.target?.value ?? '',
                                }))}
                                entryMode={ENTRY_MODE.UPPER}
                                formState={formState}
                                width="420px"
                            />
                        </div>
                        <CoreVSep />
                        <div>
                            <CoreToggle
                                label="Cliente Especial"
                                value={formData.esp}
                                onChange={(event) => setFormData((prev) => ({
                                    ...prev,
                                    esp: normalizeEspValue(event?.target?.value),
                                }))}
                                formState={formState}
                            />
                        </div>
                    </CoreGroup>
                </CoreWindowForm>

                <CoreSearch
                    open={isSearchModalOpen}
                    onClose={() => setIsSearchModalOpen(false)}
                    onSelect={handleSearchSelect}
                    title="Buscar Cliente"
                    columns={searchColumns}
                    returnField="id"
                    apiFunctionName="clientesLoad"
                    preloadData={true}
                />
            </CoreModal>

            <BackdropLoader />
            <ErrorModal />
        </>
    );
};

export default Clientes;
