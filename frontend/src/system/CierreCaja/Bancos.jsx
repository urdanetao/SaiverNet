import { useEffect, useMemo, useRef, useState } from 'react';
import { BiSave, BiX } from 'react-icons/bi';
import { IoMdAdd } from "react-icons/io";
import { TbBuildingBank } from 'react-icons/tb';
import { FaRegEdit, FaRegTrashAlt } from "react-icons/fa";
import { IoExitOutline, IoSearch } from "react-icons/io5";
import { COLOR_MAP, ENTRY_MODE, FORMSTATE } from '../../util/constants';
import useLazyFetch from "../../hooks/useLazyFetch/useLazyFetch";
import {
    CoreGroup,
    CoreModal,
    CoreSearch,
    CoreText,
    CoreWindowForm,
    showConfirm,
} from '../../components';

const createInitialFormData = () => ({
    id: '',
    nombre: '',
});

const Bancos = ({ open = false, onClose }) => {
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();
    const [formData, setFormData] = useState(createInitialFormData);
    const backupData = useRef({});
    const [formState, setFormState] = useState(FORMSTATE.NOSHOW);
    const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
    const [shouldRefreshOnClose, setShouldRefreshOnClose] = useState(false);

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
            width: '350px',
            hidden: false,
        },
    ]), []);

    useEffect(() => {
        if (open) {
            setFormData(createInitialFormData());
            setFormState(FORMSTATE.NOSHOW);
            setIsSearchModalOpen(false);
            setShouldRefreshOnClose(false);
        }
    }, [open]);

    const closeModal = () => {
        if (typeof onClose === 'function') {
            onClose(shouldRefreshOnClose);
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
        const params = formData;
        const response = await fetchData("bancosSave", params);
        if (response?.status !== true) {
            return;
        }

        setFormData((previous) => ({ ...previous, ...response.data }));
        setFormState(FORMSTATE.SHOWING);
        setShouldRefreshOnClose(true);
    };

    const handleCancel = () => {
        setFormData(backupData.current);
        setFormState(backupData.current.id === '' ? FORMSTATE.NOSHOW : FORMSTATE.SHOWING);
    };

    const executeDelete = async () => {
        const params = formData;
        const response = await fetchData("bancosDelete", params);
        if (response?.status !== true) {
            return;
        }

        setFormData(createInitialFormData());
        setFormState(FORMSTATE.NOSHOW);
        setShouldRefreshOnClose(true);
    };

    const handleDelete = () => {
        if (String(formData?.id ?? '').trim() === '') {
            return;
        }

        showConfirm({
            icon: <FaRegTrashAlt size={16} />,
            text: formData?.nombre
                ? `Se eliminara el banco ${formData.nombre}. Desea continuar?`
                : 'Se eliminara el banco seleccionado. Desea continuar?',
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
                ariaLabel="Bancos"
            >
                <CoreWindowForm
                    icon={<TbBuildingBank size={20} />}
                    title="Catalogo de Bancos"
                    color={COLOR_MAP.notify}
                    buttons={actionButtons}
                >
                    <CoreGroup label="Bancos">
                        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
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
                    </CoreGroup>
                </CoreWindowForm>

                <CoreSearch
                    open={isSearchModalOpen}
                    onClose={() => setIsSearchModalOpen(false)}
                    onSelect={handleSearchSelect}
                    title="Buscar Banco"
                    columns={searchColumns}
                    returnField="id"
                    apiFunctionName="bancosLoad"
                    preloadData={true}
                />
            </CoreModal>

            <BackdropLoader />
            <ErrorModal />
        </>
    );
};

export default Bancos;
