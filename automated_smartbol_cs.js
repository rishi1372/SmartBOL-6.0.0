/*********************************************************************************************
 * Copyright © 2025, Oracle and/or its LST Counsaltacy Pvt. Ltd., All rights reserved.
 *
 * Name:            Automated Accrual Journals CS (automated_accrual_journals_cs.js)
 *
 * Version:         2.1.0   -   20-Jun-2025  -   PB.     -   Initial development.
 *
 * Author:          LiveStrong Technologies
 *
 * Purpose:         This script is used to create automated accrual journals.
 * 
 * Script:          customscript_automated_accrualjournal_cs
 *
 * Notes: 
 *
 * Dependencies:
 *********************************************************************************************/
/**
 * @NApiVersion 2.1
 * @NScriptType ClientScript 
 * @NModuleScope SameAccount
 */
define(['N/url', 'N/https', 'N/currentRecord', 'N/format'],
/**
  * @param {url} url
  * @param {https} https
  * @param {currentRecord} currentRecord
  * @param {format} format
 */
(url, https, currentRecord, format) =>
{
    var strDebugTitle = "automated_accrual_journals_cs";

    /**
     * Function to be executed when a field is changed by a user or client side call.
     *
     * @param {Object} context
     * @param {Record} context.currentRecord - Current form record
     * @param {string} context.sublistId - Sublist name
     * @param {string} context.fieldId - Field name
     * @param {number} context.lineNum - Line number. Will be undefined if not a sublist or matrix field
     * @param {number} context.columnNum - Line number. Will be undefined if not a matrix field
     *
     * @since 2015.2
     */

    const fieldChanged = (context) =>
    {
        strDebugTitle = "automated_smartbol_cs (fieldChanged)";
        try
        {
            var objRecord = context.currentRecord;
            var bodyFieldID = context.fieldId;
            var sublistID = context.sublistId;
            var sublistFieldID = context.fieldId;
            if(bodyFieldID == "custpage_select_customer" || bodyFieldID == "custpage_select_transaction_type" || bodyFieldID == "custpage_date" || bodyFieldID == "custpage_posting_period")
            {
                var nCustomerFilters = objRecord.getValue({ fieldId: "custpage_select_customer" });
                var nTransactionTypeFilters = objRecord.getValue({ fieldId: "custpage_select_transaction_type" });
                var nSelectedPage = objRecord.getValue({ fieldId: "custpage_select_page" }) || "";
                var nTransactionsPerPage = objRecord.getValue({ fieldId: "custpage_transactionsperpage" }) || "";
                var nDateFilter = objRecord.getValue({ fieldId: "custpage_date" }) || "";
                // var d = new Date(nDateFilter);
                // var day = ("0" + d.getDate()).slice(-2);
                // var monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
                // var mon = monthNames[d.getMonth()];
                // var year = d.getFullYear();
                // nDateFilter = day + '-' + mon + '-' + year;
                if(isThereValue(nDateFilter)) {
                    nDateFilter = parseDate(nDateFilter);
                }

                
                console.log(strDebugTitle+" || nDateFilter : "+nDateFilter);
                var nPostingPeriodFilter = objRecord.getValue({ fieldId: "custpage_posting_period" }) || "";
                // console.log(strDebugTitle+" || nCustomerFilters : "+nCustomerFilters+" || nTransactionTypeFilters : "+nTransactionTypeFilters+" || nSelectedPage : "+nSelectedPage+" || nTransactionsPerPage : "+nTransactionsPerPage +" || nDateFilter : "+nDateFilter+" || nPostingPeriodFilter : "+nPostingPeriodFilter);
                var nSuiteletURL = url.resolveScript({ scriptId: "customscript_automated_smartbol_su", deploymentId: "customdeploy_automated_smartbol_su", returnExternalUrl: false });
                nSuiteletURL += "&customer=" + nCustomerFilters + "&transactionType=" + nTransactionTypeFilters + "&selectPage=" + nSelectedPage + "&transactionsPerPage=" + nTransactionsPerPage + "&date=" + nDateFilter + "&postingPeriod=" + nPostingPeriodFilter;
                window.onbeforeunload = null;
                window.open(nSuiteletURL, '_self');
            }
            if(bodyFieldID == "custpage_select_page" || bodyFieldID == "custpage_transactionsperpage")
            {
                var nCustomerFilters = objRecord.getValue({ fieldId: "custpage_select_customer" });
                var nTransactionTypeFilters = objRecord.getValue({ fieldId: "custpage_select_transaction_type" });
                var nSelectedPage = objRecord.getValue({ fieldId: "custpage_select_page" });
                var nTransactionsPerPage = objRecord.getValue({ fieldId: "custpage_transactionsperpage" });
                console.log(strDebugTitle+" || nCustomerFilters : "+nCustomerFilters+" || nTransactionTypeFilters : "+nTransactionTypeFilters+" || nSelectedPage : "+nSelectedPage+" || nTransactionsPerPage : "+nTransactionsPerPage);
                var nSuiteletURL = url.resolveScript({ scriptId: "customscript_automated_smartbol_su", deploymentId: "customdeploy_automated_smartbol_su", returnExternalUrl: false });
                nSuiteletURL += "&customer=" + nCustomerFilters + "&transactionType=" + nTransactionTypeFilters + "&selectPage=" + nSelectedPage + "&transactionsPerPage=" + nTransactionsPerPage;
                window.onbeforeunload = null;
                window.open(nSuiteletURL, '_self');
            }
        }
        catch (err) {
            console.log(strDebugTitle+" (fieldChanged) Error : "+JSON.stringify({ error: { code: err.name, message: err.message } }));
            alert(strDebugTitle+" (fieldChanged) Error : "+JSON.stringify({ error: { code: err.name, message: err.message } }));
        }
    }

    /**
     * Function to be executed after the submit button is pressed but before the form is submitted.
     *
     * @param {Object} context
     * @param {Record} context.currentRecord - Current form record
     *
     * @since 2015.2
     */
    const saveRecord = (context) =>
    {
        strDebugTitle = "automated_smartbol_cs (saveRecord)";
        try
        {
            var nUnSelectedLines = [];
            var objRecord = context.currentRecord;
            var nNumOfLines = objRecord.getLineCount({ sublistId: 'custpage_list_selecttransactions' });
            console.log(strDebugTitle+" || nNumOfLines : "+nNumOfLines);
            for(var i=0; i<nNumOfLines; i++) 
            {
                var nTranSelected = objRecord.getSublistValue({ sublistId: 'custpage_list_selecttransactions', fieldId: 'custpage_list_select', line: i });
                if(nTranSelected == false) {
                    nUnSelectedLines.push(nTranSelected);
                }
            }
            console.log(strDebugTitle+" || nUnSelectedLines : ("+nUnSelectedLines.length+" == "+nNumOfLines+")");
            if(nUnSelectedLines.length == nNumOfLines) {
                alert("You must select at least one transaction line to process shipment upload to SmartBOL.");
                return false;
            }
            return true;
        }
        catch(err) {
            console.log(strDebugTitle+" (fieldChanged) Error : "+JSON.stringify({ error: { code: err.name, message: err.message } }));
            alert(strDebugTitle+" (fieldChanged) Error : "+JSON.stringify({ error: { code: err.name, message: err.message } }));
        }
    }

    const refreshPage = () =>
    {
        window.location.reload();
    };

    function parseDate(dateValue) {
        // Parse and format the input date
        var parsedDate = format.parse({
            value: dateValue,
            type: format.Type.DATE,
        });

        var formattedDate = format.format({
            value: parsedDate,
            type: format.Type.DATE,
        });

        log.debug('Formatted Date in parseDate', formattedDate);
        return formattedDate;
        
    }

    const clearAll = () =>
    {
        var nSuiteletURL = url.resolveScript({ scriptId: "customscript_automated_smartbol_su", deploymentId: "customdeploy_automated_smartbol_su", returnExternalUrl: false });
        window.open(nSuiteletURL, '_self');
    };

    const isThereValue = (value) =>
    {
        if (value != 'null' && value != null && value != '' && value != ' ' && value != undefined && value != 'undefined' && value != 'NaN' && value != NaN) {
            return true;
        } else {
            return false;
        }
    }

    function sendToSmartBOL_bulk() {
        var rec = currentRecord.get();
        var lineCount = rec.getLineCount({ sublistId: 'custpage_list_selecttransactions' });

        var selectedData = [];

        for (var i = 0; i < lineCount; i++) {

            var isSelected = rec.getSublistValue({ sublistId: 'custpage_list_selecttransactions', fieldId: 'custpage_list_select', line: i });

            if (isSelected) {
                selectedData.push({ 
                    internalId: rec.getSublistValue({ sublistId:'custpage_list_selecttransactions', fieldId:'custpage_list_internalid', line:i }), 
                    transactionType: rec.getSublistValue({ sublistId:'custpage_list_selecttransactions', fieldId:'custpage_list_transaction_type', line:i }) });
            }
        }

        if (selectedData.length === 0) {
            alert("Please select at least one line.");
            return;
        }

        // Fill hidden fields
        rec.setValue({ fieldId: 'custpage_selected_json', value: JSON.stringify(selectedData) });
        rec.setValue({ fieldId: 'custpage_action_type', value: "SINGLE" });

        document.forms[0].submit();

    }

    function sendToSmartBOLConsolidated_bulk() {
        var rec = currentRecord.get();
        var lineCount = rec.getLineCount({ sublistId:'custpage_list_selecttransactions' });

        var selectedData = [];

        for (var i = 0; i < lineCount; i++) {
            var isSelected = rec.getSublistValue({ sublistId: 'custpage_list_selecttransactions', fieldId: 'custpage_list_select', line: i });

            if (isSelected) {
                selectedData.push({
                    internalId: rec.getSublistValue({ sublistId:'custpage_list_selecttransactions', fieldId:'custpage_list_internalid', line:i }),
                    transactionType: rec.getSublistValue({ sublistId:'custpage_list_selecttransactions', fieldId:'custpage_list_transaction_type', line:i })
                });
            }
        }

        if (selectedData.length === 0) {
            alert("Please select at least one line.");
            return;
        }

        rec.setValue({ fieldId: 'custpage_selected_json', value: JSON.stringify(selectedData) });
        rec.setValue({ fieldId: 'custpage_action_type', value: "CONSOLIDATED" });

        document.forms[0].submit();
    }

    return {
        fieldChanged : fieldChanged,
        saveRecord : saveRecord,
        refreshPage : refreshPage,
        clearAll : clearAll,
        sendToSmartBOL_bulk : sendToSmartBOL_bulk,
        sendToSmartBOLConsolidated_bulk : sendToSmartBOLConsolidated_bulk
    }
});