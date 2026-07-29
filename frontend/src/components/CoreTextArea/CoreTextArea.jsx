
import React, { useState, useRef, forwardRef, useImperativeHandle } from 'react';
import { FORMSTATE, ENTRY_MODE } from '../../util/constants';
import { focusElement } from '../../util/focusNavigation';

const CoreTextArea = forwardRef(({
    label = 'Label',
    value = '',
    onChange,
    width,
    visible = true,
    disabled = false,
    rows = 3,
    entryMode = ENTRY_MODE.NORMAL,
    maxLength,
    formState = FORMSTATE.NOSHOW,
    ignoreFormState = false,
    wrapperStyle,
    labelStyle,
    inputStyle,
}, ref) => {
    const [isFocused, setIsFocused] = useState(false);
    const textareaRef = useRef(null);

    useImperativeHandle(ref, () => ({
        focus: () => {
            focusElement(textareaRef.current);
        },
    }));

    const hasValue = value !== undefined && value !== null && String(value).length > 0;
    const isLabelNormalState = isFocused || hasValue;

    if (typeof width === 'number') {
        width = `${width}px`;
    }
    if (typeof width !== 'string') {
        width = '200px';
    }

    const handleChange = (e) => {
        let val = e.target.value;
        if (entryMode === ENTRY_MODE.LOWER) {
            val = val.toLowerCase();
        } else if (entryMode === ENTRY_MODE.UPPER) {
            val = val.toUpperCase();
        }
        if (onChange) {
            e.target.value = val;
            onChange(e);
        }
    };

    let isDisabled = disabled;
    if (!ignoreFormState) {
        if (formState === FORMSTATE.NOSHOW || formState === FORMSTATE.SHOWING) {
            isDisabled = true;
        } else if (formState === FORMSTATE.EDITING) {
            isDisabled = disabled;
        }
    }

    const wrapperStyles = {
        position: 'relative',
        paddingTop: '16px',
        width,
        display: visible ? undefined : 'none',
        ...wrapperStyle,
    };

    const labelBaseStyles = {
        position: 'absolute',
        left: '10px',
        top: '24px',
        backgroundColor: 'transparent',
        borderRadius: '5px',
        padding: '0 5px',
        fontSize: '14px',
        color: '#aaa',
        pointerEvents: 'none',
        transition: 'all 0.2s ease-out',
    };

    const labelUpStyles = {
        left: '5px',
        top: '0',
        fontSize: '11px',
        backgroundColor: '#fff',
    };

    const labelFocusedStyles = {
        color: '#4285F4',
    };

    const labelStyles = {
        ...labelBaseStyles,
        ...(isLabelNormalState ? labelUpStyles : {}),
        ...(isFocused ? labelFocusedStyles : {}),
        ...labelStyle,
    };

    const textareaBaseStyles = {
        width: '100%',
        fontSize: '14px',
        color: '#666',
        padding: '8px 8px',
        borderWidth: '1px',
        borderStyle: 'solid',
        borderColor: '#ccc',
        borderRadius: '4px',
        outline: 'none',
        backgroundColor: '#fff',
        resize: 'none',
        fontFamily: 'inherit',
        boxSizing: 'border-box',
    };

    const textareaFocusedStyles = {
        borderColor: '#4285F4',
        boxShadow: '0 0 5px rgba(66, 133, 244, 0.5)',
    };

    const textareaDisabledStyles = {
        backgroundColor: '#fafafa',
        color: '#aaa',
    };

    const textareaStyles = {
        ...textareaBaseStyles,
        ...(isFocused ? textareaFocusedStyles : {}),
        ...(isDisabled ? textareaDisabledStyles : {}),
        ...inputStyle,
    };

    return (
        <div style={wrapperStyles}>
            <label style={labelStyles}>
                {label}
            </label>
            <textarea
                ref={textareaRef}
                value={value ?? ''}
                onChange={handleChange}
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
                style={textareaStyles}
                maxLength={maxLength}
                disabled={isDisabled}
                rows={rows}
                spellCheck={false}
            />
        </div>
    );
});

export default CoreTextArea;
