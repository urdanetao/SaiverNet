
import { useEffect, useMemo, useRef, useState } from 'react';
import { BiSave, BiX } from 'react-icons/bi';
import { IoMdAdd } from 'react-icons/io';
import { FaRegEdit, FaRegTrashAlt, FaUserCog } from 'react-icons/fa';
import { IoSearch } from 'react-icons/io5';
import { COLOR_MAP, ENTRY_MODE, FORMSTATE } from '../../util/constants';
import useLazyFetch from '../../hooks/useLazyFetch/useLazyFetch';
import { getSessionData, normalizeBoolean } from '../../util/util';
import {
    CoreButton,
    CoreGroup,
    CoreSearch,
    CoreText,
    CoreToggle,
    CoreVSep,
    CoreWindowForm,
    showConfirm,
} from '../../components';
import SetPassword from './SetPassword';

const createInitialFormData = () => ({
    id: '',
    nickname: '',
    nombre: '',
    cargo: '',
    email: '',
    telefono1: '',
    telefono2: '',
    admin: '0',
    changepwd: '0',
});

const Usuarios = () => {
    const { fetchData, BackdropLoader, ErrorModal } = useLazyFetch();
    const [formData, setFormData] = useState(createInitialFormData);
    const backupData = useRef({});
    const [formState, setFormState] = useState(FORMSTATE.NOSHOW);
    const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
    const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);

    const sessionUser = getSessionData().user;
    const currentUserId = sessionUser?.id ?? '';
    const isAdmin = String(sessionUser?.admin ?? '') === '1';

    const searchColumns = useMemo(() => ([
        {
            title: 'ID',
            field: 'id',
            align: 'right',
            width: '50px',
            hidden: false,
        },
        {
            title: 'USUARIO',
            field: 'nickname',
            align: 'left',
            width: '120px',
            hidden: false,
        },
        {
            title: 'NOMBRE',
            field: 'nombre',
            align: 'left',
            width: '250px',
            hidden: false,
        },
        {
            title: 'CARGO',
            field: 'cargo',
            align: 'left',
            width: '180px',
            hidden: false,
        },
        {
            title: 'EMAIL',
            field: 'email',
            align: 'left',
            width: '200px',
            hidden: false,
        },
    ]), []);

    useEffect(() => {
        setFormData(createInitialFormData());
        setFormState(FORMSTATE.NOSHOW);
        setIsSearchModalOpen(false);
    }, []);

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
        if (!isAdmin && String(formData.id) !== String(currentUserId)) {
            return;
        }

        const params = {
            ...formData,
            admin: isAdmin ? normalizeBoolean(formData.admin) : '0',
        };

        const response = await fetchData('usuariosSave', params);
        if (response?.status !== true) {
            return;
        }

        setFormData((previous) => ({
            ...previous,
            ...response.data,
            admin: normalizeBoolean(previous.admin),
        }));
        setFormState(FORMSTATE.SHOWING);
    };

    const handleCancel = () => {
        setFormData({
            ...backupData.current,
            admin: normalizeBoolean(backupData.current?.admin),
        });
        setFormState(backupData.current.id === '' ? FORMSTATE.NOSHOW : FORMSTATE.SHOWING);
    };

    const executeDelete = async () => {
        if (String(formData.id) === String(currentUserId)) {
            return;
        }

        const params = formData;
        const response = await fetchData('usuariosDelete', params);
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
                ? `Se eliminara el usuario ${formData.nombre}. Desea continuar?`
                : 'Se eliminara el usuario seleccionado. Desea continuar?',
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

        if (!isAdmin && String(selectedRow.id) !== String(currentUserId)) {
            return;
        }

        const nextFormData = {
            id: selectedId ?? selectedRow.id ?? '',
            nickname: selectedRow.nickname ?? '',
            nombre: selectedRow.nombre ?? '',
            cargo: selectedRow.cargo ?? '',
            email: selectedRow.email ?? '',
            telefono1: selectedRow.telefono1 ?? '',
            telefono2: selectedRow.telefono2 ?? '',
            admin: normalizeBoolean(selectedRow.admin),
            changepwd: normalizeBoolean(selectedRow.changepwd),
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
            disabled: formState === FORMSTATE.EDITING || !isAdmin,
            onClick: handleNew,
        },
        {
            key: 'edit',
            label: 'Editar',
            icon: <FaRegEdit size={18} />,
            disabled: formState !== FORMSTATE.SHOWING || !isAdmin,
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
            disabled: formState !== FORMSTATE.SHOWING || !isAdmin || String(formData.id) === String(currentUserId),
            onClick: handleDelete,
        },
        {
            key: 'search',
            label: 'Buscar',
            icon: <IoSearch size={20} />,
            disabled: formState === FORMSTATE.EDITING,
            onClick: handleSearch,
        },
    ];

    const handlePassword = () => {
        if (formData.id === '') {
            return;
        }

        setIsPasswordModalOpen(true);
    };

    return (
        <>
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-start' }}>
                <CoreWindowForm
                    icon={<FaUserCog size={20} />}
                    title="Maestro de Usuarios"
                    color={COLOR_MAP.info}
                    buttons={actionButtons}
                >
                    <CoreGroup label="Usuarios">
                        <CoreText
                            label="Id"
                            value={formData.id}
                            width="60px"
                            visible={false}
                        />
                        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '10px' }}>
                            <CoreText
                                label="Usuario"
                                value={formData.nickname}
                                onChange={(event) => setFormData((prev) => ({
                                    ...prev,
                                    nickname: event?.target?.value ?? '',
                                }))}
                                entryMode={ENTRY_MODE.LOWER}
                                formState={formState}
                                width="150px"
                            />
                            <CoreButton
                                label='Password'
                                color={COLOR_MAP.error}
                                ignoreFormState={true}
                                disabled={formState != FORMSTATE.SHOWING }
                                onClick={handlePassword}
                            />
                        </div>
                        <CoreVSep size={5} />
                        <CoreText
                            label="Nombre"
                            value={formData.nombre}
                            onChange={(event) => setFormData((prev) => ({
                                ...prev,
                                nombre: event?.target?.value ?? '',
                            }))}
                            entryMode={ENTRY_MODE.UPPER}
                            formState={formState}
                            width="310px"
                        />
                        <CoreVSep size={5} />
                        <CoreText
                            label="Cargo"
                            value={formData.cargo}
                            onChange={(event) => setFormData((prev) => ({
                                ...prev,
                                cargo: event?.target?.value ?? '',
                            }))}
                            entryMode={ENTRY_MODE.UPPER}
                            formState={formState}
                            width="310px"
                        />
                        <CoreVSep size={5} />
                        <CoreText
                            label="Email"
                            value={formData.email}
                            onChange={(event) => setFormData((prev) => ({
                                ...prev,
                                email: event?.target?.value ?? '',
                            }))}
                            entryMode={ENTRY_MODE.LOWER}
                            formState={formState}
                            width="310px"
                        />
                        <CoreVSep size={5} />
                        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '10px' }}>
                            <CoreText
                                label="Telefono 1"
                                value={formData.telefono1}
                                onChange={(event) => setFormData((prev) => ({
                                    ...prev,
                                    telefono1: event?.target?.value ?? '',
                                }))}
                                formState={formState}
                                width="150px"
                            />
                            <CoreText
                                label="Telefono 2"
                                value={formData.telefono2}
                                onChange={(event) => setFormData((prev) => ({
                                    ...prev,
                                    telefono2: event?.target?.value ?? '',
                                }))}
                                formState={formState}
                                width="150px"
                            />
                        </div>
                        <CoreVSep size={15} />
                        <CoreToggle
                            label="El usuario es administrador"
                            value={formData.admin}
                            onChange={(event) => setFormData((prev) => ({
                                ...prev,
                                admin: normalizeBoolean(event?.target?.value),
                            }))}
                            formState={formState}
                        />
                        <CoreVSep size={15} />
                        <CoreToggle
                            label="La contraseña es temporal"
                            value={formData.changepwd}
                            onChange={(event) => setFormData((prev) => ({
                                ...prev,
                                changepwd: normalizeBoolean(event?.target?.value),
                            }))}
                            formState={formState}
                        />
                    </CoreGroup>
                </CoreWindowForm>
            </div>

            <CoreSearch
                open={isSearchModalOpen}
                onClose={() => setIsSearchModalOpen(false)}
                onSelect={handleSearchSelect}
                title="Buscar Usuario"
                columns={searchColumns}
                returnField="id"
                apiFunctionName="usuariosSearch"
                showMaxRows={5}
                preloadData={true}
                filterRows={!isAdmin ? (rows) => rows.filter((r) => String(r.id) === String(currentUserId)) : undefined}
            />

            <SetPassword
                open={isPasswordModalOpen}
                onClose={() => setIsPasswordModalOpen(false)}
                userData={formData}
            />

            <BackdropLoader />
            <ErrorModal />
        </>
    );
};

export default Usuarios;
