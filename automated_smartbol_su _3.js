/*********************************************************************************************
* Copyright © 2025/26, Oracle and/or its LST Counsaltacy Pvt. Ltd., All rights reserved.
*
* Name:            (automated_smart_bol_su.js)
*
* Version:         2.1  -   09-Dec-2025  -   RS.     -   Initial development.
*
* Author:          LST Counsaltacy Pvt. Ltd
*
* Purpose:         Suitelet for Bulk Process - Shipment Upload To SmartBOL.
*
* Script:          customscript_automated_smartbol_su
* Deploy:          customdeploy_automated_smartbol_su
* 
* Libraries:       
*
*********************************************************************************************/
/**
 * @NApiVersion 2.1
 * @NScriptType Suitelet
 * @NModuleScope public
 */
define(['N/url', 'N/file', 'N/task', 'N/https', 'N/format', 'N/search', 'N/record', 'N/config', 'N/runtime', 'N/redirect', 'N/ui/message', 'N/ui/serverWidget'],
    /**
     * @param {url} url
     * @param {file} file
     * @param {task} task
     * @param {https} https
     * @param {format} format
     * @param {search} search
     * @param {record} record
     * @param {runtime} runtime
     * @param {redirect} redirect
     * @param {message} message
     * @param {serverWidget} serverWidget
    **/
    (url, file, task, https, format, search, record, config, runtime, redirect, message, serverWidget) => {
        var strDebugTitle = "automated_smart_bol_su";

        /**
         * Definition of the Suitelet script trigger point.
         *
         * @param {Object} context
         * @param {ServerRequest} context.request - Encapsulation of the incoming request
         * @param {ServerResponse} context.response - Encapsulation of the Suitelet response
         * @Since 2015.2
        **/
        const onRequest = (context) => {
            strDebugTitle = "automated_smart_bol_su (onRequest)";
            try {
                var request = context.request;
                var response = context.response;
                var nUserObj = runtime.getCurrentUser();
                var nCurrentUserId = nUserObj.id;
                var nUserRoleId = nUserObj.role;
                var nUserName = nUserObj.name;
                var nCustomer = request.parameters.customer || "";
                var strnCustomer = String(nCustomer);
                var nTransactionType = request.parameters.transactionType || "";
                var nParamSelectPage = request.parameters.selectPage || "";
                var nParamTransactionsPerPage = request.parameters.transactionsPerPage || "";
                var nParamDate = request.parameters.date || "";
                log.debug({ title: "nDate", details: 'nDate : ' + nParamDate });
                var nParamPostingPeriod = request.parameters.postingPeriod || "";
                log.debug({ title: "nPostingPeriod", details: 'nPostingPeriod : ' + nParamPostingPeriod });
                
                // log.debug({ title: strDebugTitle, details: 'nCurrentUserId : ' + nCurrentUserId + " || nUserRoleId : " + nUserRoleId + " || nUserName : " + nUserName });
                // log.debug({ title: strDebugTitle, details: 'nCustomer : ' + nCustomer + " || nTransactionType : " + nTransactionType + " || nParamSelectPage : " + nParamSelectPage + " || nParamTransactionsPerPage : " + nParamTransactionsPerPage });

                if (request.method === 'GET') {
                    var nAutomatedSalesOrderANDitemFulfillmentDetails = getSalesOrderANDitemFulfillmentDetails(nCustomer, nTransactionType, nParamDate);
                    log.debug({ title:'nAutomatedSalesOrderANDitemFulfillmentDetails length', details: nAutomatedSalesOrderANDitemFulfillmentDetails.length });

                    var nForm = serverWidget.createForm({ title: "Bulk Process - Shipment Upload To SmartBOL" });
                    var disablePost = false;

                    //Search Filters
                    nForm.addFieldGroup({ id: "custpage_group_searchfilters", label: "Search Filters" });

                    var nSelectCustomer = nForm.addField({ id: "custpage_select_customer", type: serverWidget.FieldType.SELECT, label: "CUSTOMER", source: "customer", container: "custpage_group_searchfilters" });
                    nSelectCustomer.setHelpText({ help: "Select the Customer." });
                    nSelectCustomer.updateLayoutType({ layoutType: serverWidget.FieldLayoutType.STARTROW });
                    if (isThereValue(nCustomer)) {
                        nSelectCustomer.defaultValue = nCustomer;
                    }
                    
                    var nSelectTransactionType = nForm.addField({id: "custpage_select_transaction_type",type: serverWidget.FieldType.SELECT,label: "TRANSACTION TYPE",container: "custpage_group_searchfilters"});
                    nSelectTransactionType.addSelectOption({ value: '', text: '' });
                    nSelectTransactionType.addSelectOption({ value: 'SalesOrd', text: 'Sales Order' });
                    nSelectTransactionType.addSelectOption({ value: 'ItemShip', text: 'Item Fulfillment' });
                    nSelectTransactionType.setHelpText({ help: "Select the transaction type." });
                    nSelectTransactionType.updateLayoutType({ layoutType: serverWidget.FieldLayoutType.ENDROW });
                    if (isThereValue(nTransactionType)) {
                        nSelectTransactionType.defaultValue = nTransactionType;
                    }

                    var nPostingPeriod = nForm.addField({ id: "custpage_posting_period", type: serverWidget.FieldType.SELECT, label: "POSTING PERIOD", source: "postingperiod", container: "custpage_group_searchfilters" });
                    nPostingPeriod.setHelpText({ help: "Select the Posting Period." });
                    nPostingPeriod.updateLayoutType({ layoutType: serverWidget.FieldLayoutType.OUTSIDEBELOW });
                    

                    var nDate = nForm.addField({ id: "custpage_date", type: serverWidget.FieldType.DATE, label: "DATE", container: "custpage_group_searchfilters" });
                    nDate.setHelpText({ help: "Select the Date." });
                    nDate.updateLayoutType({ layoutType: serverWidget.FieldLayoutType.OUTSIDEBELOW });
                    if(isThereValue(nParamDate)) {
                        nDate.defaultValue = nParamDate;
                    }

                    var selectedDataField = nForm.addField({ id: 'custpage_selected_json', type: serverWidget.FieldType.LONGTEXT, label: 'Selected Data' });
                    selectedDataField.updateDisplayType({ displayType: serverWidget.FieldDisplayType.HIDDEN });

                    var actionTypeField = nForm.addField({ id: 'custpage_action_type', type: serverWidget.FieldType.TEXT, label: 'Action Type' });
                    actionTypeField.updateDisplayType({ displayType: serverWidget.FieldDisplayType.HIDDEN });


                    // Transactions
                    var nSelectTransactionsSubTab = nForm.addSubtab({ id: "custpage_subtab_transactions", label: "Transactions" });

                    if (nAutomatedSalesOrderANDitemFulfillmentDetails.length > 0) {
                        var nSelectPage = nForm.addField({ id: 'custpage_select_page', type: serverWidget.FieldType.SELECT, label: 'Select Page', container: 'custpage_subtab_selecttransactions' });
                        var nSelectPageCount = getSelectPage(nAutomatedSalesOrderANDitemFulfillmentDetails.length, nParamTransactionsPerPage);
                        if (nSelectPageCount.length > 0) {
                            for (var s = 0; s < nSelectPageCount.length; s++) {
                                nSelectPage.addSelectOption({ value: s, text: nSelectPageCount[s].start + " to " + nSelectPageCount[s].mid + " of " + nSelectPageCount[s].end });
                            }
                        } else {
                            nSelectPage.addSelectOption({ value: "0", text: "0 to 00 of 00" });
                        }

                        nSelectPage.updateDisplaySize({ height: 60, width: 130 });
                        nSelectPage.updateLayoutType({ layoutType: serverWidget.FieldLayoutType.STARTROW });
                        if (isThereValue(nParamSelectPage)) {
                            nSelectPage.defaultValue = nParamSelectPage;
                        }
                        var nTransactionsPerPage = nForm.addField({ id: 'custpage_transactionsperpage', type: serverWidget.FieldType.SELECT, label: 'Transactions Per Page', container: 'custpage_subtab_selecttransactions' });
                        nTransactionsPerPage.addSelectOption({ value: "50", text: "50" });
                        nTransactionsPerPage.addSelectOption({ value: "100", text: "100" });
                        nTransactionsPerPage.addSelectOption({ value: "200", text: "200" });
                        nTransactionsPerPage.addSelectOption({ value: "300", text: "300" });
                        nTransactionsPerPage.addSelectOption({ value: "400", text: "400" });
                        nTransactionsPerPage.addSelectOption({ value: "500", text: "500" });
                        nTransactionsPerPage.updateDisplaySize({ height: 60, width: 70 });
                        nTransactionsPerPage.updateLayoutType({ layoutType: serverWidget.FieldLayoutType.ENDROW });
                        
                        if (isThereValue(nParamTransactionsPerPage)) {
                            nTransactionsPerPage.defaultValue = nParamTransactionsPerPage;
                        }
                    }

                    var nSelectTransactionsList = nForm.addSublist({ id: "custpage_list_selecttransactions", type: serverWidget.SublistType.LIST, label: "Transactions", tab: "custpage_subtab_selecttransactions" });
                    if (nAutomatedSalesOrderANDitemFulfillmentDetails.length > 0) {
                        nSelectTransactionsList.addMarkAllButtons();
                    }
                    nSelectTransactionsList.addField({ id: 'custpage_list_internalid', type: serverWidget.FieldType.TEXT, label: 'Internal ID' }).updateDisplayType({ displayType: serverWidget.FieldDisplayType.HIDDEN });
                    nSelectTransactionsList.addField({ id: 'custpage_list_select', type: serverWidget.FieldType.CHECKBOX, label: 'Select' }).updateDisplayType({ displayType: serverWidget.FieldDisplayType.ENTRY });
                    nSelectTransactionsList.addField({ id: 'custpage_list_transaction_type', type: serverWidget.FieldType.TEXT, label: 'Transaction Type' });
                    nSelectTransactionsList.addField({ id: 'custpage_list_date', type: serverWidget.FieldType.DATE, label: 'Date' });
                    nSelectTransactionsList.addField({ id: 'custpage_list_order_number', type: serverWidget.FieldType.TEXT, label: 'Order #' });
                    nSelectTransactionsList.addField({ id: 'custpage_list_customer_project_name', type: serverWidget.FieldType.TEXT, label: 'Customer: Project Name' });
                    nSelectTransactionsList.addField({ id: 'custpage_list_memo', type: serverWidget.FieldType.TEXT, label: 'Memo' }).updateDisplayType({ displayType: serverWidget.FieldDisplayType.INLINE });
                    nSelectTransactionsList.addField({ id: 'custpage_list_currency', type: serverWidget.FieldType.TEXT, label: 'Currency', source: 'currency' }).updateDisplayType({ displayType: serverWidget.FieldDisplayType.INLINE });
                    nSelectTransactionsList.addField({ id: 'custpage_list_ship_to', type: serverWidget.FieldType.TEXT, label: 'Ship To', source: 'shipaddress' }).updateDisplayType({ displayType: serverWidget.FieldDisplayType.INLINE });
                    nSelectTransactionsList.addField({ id: 'custpage_list_linesequencenumber', type: serverWidget.FieldType.TEXT, label: 'Line Sequence Number' }).updateDisplayType({ displayType: serverWidget.FieldDisplayType.HIDDEN });
                    nSelectTransactionsList.addField({ id: 'custpage_list_ship_method', type: serverWidget.FieldType.TEXT, label: 'Ship Method', source: 'shipmethod' }).updateDisplayType({ displayType: serverWidget.FieldDisplayType.INLINE });

                    set_SubListDataValues(nAutomatedSalesOrderANDitemFulfillmentDetails, nSelectTransactionsList, nParamSelectPage, nParamTransactionsPerPage);

                    nForm.clientScriptModulePath = 'SuiteScripts/automated_smartbol_cs.js';


                    if (!disablePost) {
                        // nForm.addSubmitButton({ label: 'Submit' });
                        // nForm.addButton({ id: 'custpage_clear', label: 'Clear', functionName: 'clearAll' });
                        nForm.addButton({ id: 'custpage_send_to_smartbol', label: 'Send to SmartBOL', functionName: 'sendToSmartBOL_bulk' });
                        nForm.addButton({ id: 'custpage_send_to_smartbol_consolidated', label: 'Send to SmartBOL - Consolidated', functionName: 'sendToSmartBOLConsolidated_bulk' });
                    }

                    response.writePage(nForm);
                    
                }
                else if (request.method === 'POST') {
                    var selectedJson = request.parameters.custpage_selected_json;
                    var actionType = request.parameters.custpage_action_type;
                    log.debug({ title:'POST Data', details: 'selectedJson : ' + selectedJson + " || actionType : " + actionType });

                    var selectedData = [];
                    if (selectedJson) {
                        selectedData = JSON.parse(selectedJson);
                    }

                    log.debug("POST - Received Data", selectedData);
                    log.debug("Action Type", actionType);

                    if (selectedData.length > 0) {
                        var mrTask = task.create({
                            taskType: task.TaskType.MAP_REDUCE,
                            scriptId: 'customscript_automated_smartbol_mr',
                            deploymentId: 'customdeploy_automated_smartbol_mr',
                            params: {
                                custscript_smartbol_data: JSON.stringify(selectedData),
                                custscript_smartbol_mode: actionType
                            }
                        });
                        var taskId = mrTask.submit();

                        response.write("Processing started. Task ID: " + taskId);

                        redirect.toSuitelet({
                            scriptId: 'customscript_automated_smartbol_su',
                            deploymentId: 'customdeploy_automated_smartbol_su',
                            parameters: {}
                        });
                    }
                }

            }
            catch (err) {
                log.error({ title: strDebugTitle + ' Error', details: JSON.stringify({ error: { code: err.name, message: err.message } }) });
            }
        } 

        const getSalesOrderANDitemFulfillmentDetails = (nCustomer, nTransactionType, nParamDate) => {
            var rtnData = [];
            try{
                var nFilters = [];

                if(isThereValue(nTransactionType)) {

                    nFilters.push(["mainline","is","T"], "AND", ["custbody_smartbol_shipment_upload","is","F"], "AND", ["custbody_exclude_shipmentupld_smartbol","is","F"], "AND", ["type","anyof", nTransactionType ]);

                    if(isThereValue(nCustomer)){
                        nFilters.push("AND", ["customermain.internalid","anyof", nCustomer ]);
                    }

                    if(isThereValue(nParamDate)){
                        nFilters.push("AND", ["trandate","on", nParamDate ]);
                    }

                    var salesOrderAndItemFulfillmentSearchObj = search.create({
                        type: "transaction",
                        settings:[{"name":"consolidationtype","value":"ACCTTYPE"}],
                        filters: nFilters,
                        columns:
                        [
                            search.createColumn({name: "internalid", label: "Internal ID"}),
                            search.createColumn({name: "tranid", label: "Document Number"}),
                            search.createColumn({name: "altname", join: "customerMain", label: "Name" }),
                            search.createColumn({name: "trandate", label: "Date"}),
                            search.createColumn({name: "currency", label: "Currency"}),
                            search.createColumn({name: "shipaddress", label: "Shipping Address"}),
                            search.createColumn({name: "shipmethod", label: "Ship Via"}),
                            search.createColumn({name: "memo", label: "Memo"})
                        ]
                    });

                    var salesOrderAndItemFulfillmentSearchResults = runSearchResults(salesOrderAndItemFulfillmentSearchObj);

                    if(salesOrderAndItemFulfillmentSearchResults.length > 0){
                        for(var s=0; s<salesOrderAndItemFulfillmentSearchResults.length; s++) {
                            var searchResult = salesOrderAndItemFulfillmentSearchResults[s];
                            var nInternalId = searchResult.getValue({ name: "internalid" }) || "";
                            var nTransactionType = searchResult.recordType || "";
                            var nDate = searchResult.getValue({ name: "trandate" }) || "";
                            var nOrderNumber = searchResult.getValue({ name: "tranid" }) || "";
                            var nCustomerProjectName = searchResult.getValue({ name: "altname", join: "customerMain" }) || "";
                            var nMemo = searchResult.getValue({ name: "memo" }) || "";
                            var nCurrency = searchResult.getText({ name: "currency" }) || "";
                            var nShipTo = searchResult.getText({ name: "shipaddress" }) || "";
                            var nShipMethod = searchResult.getText({ name: "shipmethod" }) || "";
                            var nLineSequenceNumber = s + 1;

                            var objData = {
                                internalId: nInternalId,
                                transactionType: nTransactionType,
                                date: nDate,
                                orderNumber: nOrderNumber,
                                customerProjectName: nCustomerProjectName,
                                memo: nMemo,
                                currency: nCurrency,
                                shipTo: nShipTo,
                                shipMethod: nShipMethod,
                                lineSequenceNumber: nLineSequenceNumber
                            };

                            rtnData.push(objData);
                            }
                        }
                        log.debug("SalesOrderANDitemFulfillment saved search result count", salesOrderAndItemFulfillmentSearchResults.length);
                }
                else if(isThereValue(nCustomer) && !isThereValue(nTransactionType)) {
                    // nFilters.push(["mainline","is","T"], "AND", ["custbody_smartbol_shipment_upload","is","F"], "AND", ["custbody_exclude_shipmentupld_smartbol","is","F"], "AND", ["type","anyof", nTransactionType ]);
                    nFilters.push(["mainline","is","T"], "AND", ["custbody_smartbol_shipment_upload","is","F"], "AND", ["custbody_exclude_shipmentupld_smartbol","is","F"], "AND", ["type","anyof","SalesOrd","ItemShip"] );

                    if(isThereValue(nCustomer)){
                        nFilters.push("AND", ["customermain.internalid","anyof", nCustomer ]);
                    }

                    if(isThereValue(nParamDate)){
                        nFilters.push("AND", ["trandate","on", nParamDate ]);
                    }

                    var salesOrderAndItemFulfillmentSearchObj = search.create({
                        type: "transaction",
                        settings:[{"name":"consolidationtype","value":"ACCTTYPE"}],
                        filters: nFilters,
                        columns:
                        [
                            search.createColumn({name: "internalid", label: "Internal ID"}),
                            search.createColumn({name: "tranid", label: "Document Number"}),
                            search.createColumn({name: "altname", join: "customerMain", label: "Name" }),
                            search.createColumn({name: "trandate", label: "Date"}),
                            search.createColumn({name: "currency", label: "Currency"}),
                            search.createColumn({name: "shipaddress", label: "Shipping Address"}),
                            search.createColumn({name: "shipmethod", label: "Ship Via"}),
                            search.createColumn({name: "memo", label: "Memo"})
                        ]
                    });

                    var salesOrderAndItemFulfillmentSearchResults = runSearchResults(salesOrderAndItemFulfillmentSearchObj);

                    if(salesOrderAndItemFulfillmentSearchResults.length > 0){
                        for(var s=0; s<salesOrderAndItemFulfillmentSearchResults.length; s++) {
                            var searchResult = salesOrderAndItemFulfillmentSearchResults[s];
                            var nInternalId = searchResult.getValue({ name: "internalid" }) || "";
                            var nTransactionType = searchResult.recordType || "";
                            var nDate = searchResult.getValue({ name: "trandate" }) || "";
                            var nOrderNumber = searchResult.getValue({ name: "tranid" }) || "";
                            var nCustomerProjectName = searchResult.getValue({ name: "altname", join: "customerMain" }) || "";
                            var nMemo = searchResult.getValue({ name: "memo" }) || "";
                            var nCurrency = searchResult.getText({ name: "currency" }) || "";
                            var nShipTo = searchResult.getText({ name: "shipaddress" }) || "";
                            var nShipMethod = searchResult.getText({ name: "shipmethod" }) || "";
                            var nLineSequenceNumber = s + 1;

                            var objData = {
                                internalId: nInternalId,
                                transactionType: nTransactionType,
                                date: nDate,
                                orderNumber: nOrderNumber,
                                customerProjectName: nCustomerProjectName,
                                memo: nMemo,
                                currency: nCurrency,
                                shipTo: nShipTo,
                                shipMethod: nShipMethod,
                                lineSequenceNumber: nLineSequenceNumber
                            };

                            rtnData.push(objData);
                            }
                        }
                        log.debug("SalesOrderANDitemFulfillment saved search result count", salesOrderAndItemFulfillmentSearchResults.length);
                }
                else {
                    // nFilters.push(["mainline","is","T"], "AND", ["custbody_smartbol_shipment_upload","is","F"], "AND", ["custbody_exclude_shipmentupld_smartbol","is","F"], "AND", ["type","anyof", nTransactionType ]);
                    nFilters.push(["mainline","is","T"], "AND", ["custbody_smartbol_shipment_upload","is","F"], "AND", ["custbody_exclude_shipmentupld_smartbol","is","F"], "AND", ["type","anyof","SalesOrd","ItemShip"] );

                    if(isThereValue(nCustomer)){
                        nFilters.push("AND", ["customermain.internalid","anyof", nCustomer ]);
                    }

                    if(isThereValue(nParamDate)){
                        nFilters.push("AND", ["trandate","on", nParamDate ]);
                    }

                    var salesOrderAndItemFulfillmentSearchObj = search.create({
                        type: "transaction",
                        settings:[{"name":"consolidationtype","value":"ACCTTYPE"}],
                        filters: nFilters,
                        columns:
                        [
                            search.createColumn({name: "internalid", label: "Internal ID"}),
                            search.createColumn({name: "tranid", label: "Document Number"}),
                            search.createColumn({name: "altname", join: "customerMain", label: "Name" }),
                            search.createColumn({name: "trandate", label: "Date"}),
                            search.createColumn({name: "currency", label: "Currency"}),
                            search.createColumn({name: "shipaddress", label: "Shipping Address"}),
                            search.createColumn({name: "shipmethod", label: "Ship Via"}),
                            search.createColumn({name: "memo", label: "Memo"})
                        ]
                    });

                    var salesOrderAndItemFulfillmentSearchResults = runSearchResults(salesOrderAndItemFulfillmentSearchObj);

                    if(salesOrderAndItemFulfillmentSearchResults.length > 0){
                        for(var s=0; s<salesOrderAndItemFulfillmentSearchResults.length; s++) {
                            var searchResult = salesOrderAndItemFulfillmentSearchResults[s];
                            var nInternalId = searchResult.getValue({ name: "internalid" }) || "";
                            var nTransactionType = searchResult.recordType || "";
                            var nDate = searchResult.getValue({ name: "trandate" }) || "";
                            var nOrderNumber = searchResult.getValue({ name: "tranid" }) || "";
                            var nCustomerProjectName = searchResult.getValue({ name: "altname", join: "customerMain" }) || "";
                            var nMemo = searchResult.getValue({ name: "memo" }) || "";
                            var nCurrency = searchResult.getText({ name: "currency" }) || "";
                            var nShipTo = searchResult.getText({ name: "shipaddress" }) || "";
                            var nShipMethod = searchResult.getText({ name: "shipmethod" }) || "";
                            var nLineSequenceNumber = s + 1;

                            var objData = {
                                internalId: nInternalId,
                                transactionType: nTransactionType,
                                date: nDate,
                                orderNumber: nOrderNumber,
                                customerProjectName: nCustomerProjectName,
                                memo: nMemo,
                                currency: nCurrency,
                                shipTo: nShipTo,
                                shipMethod: nShipMethod,
                                lineSequenceNumber: nLineSequenceNumber
                            };

                            rtnData.push(objData);
                            }
                        }
                        log.debug("SalesOrderANDitemFulfillment saved search result count", salesOrderAndItemFulfillmentSearchResults.length);
                }
                
            }
            catch(err){
                log.error({ title:' getSalesOrderANDitemFulfillmentDetails function Error', details: JSON.stringify({ error: { code: err.name, message: err.message } }) });
            }
            return rtnData;
        }

        const getSelectPage = (nPages, nPerPage) => {
            var rtnData = [];
            try {
                if (isThereValue(nPerPage)) {
                    nPerPage = Number(nPerPage);
                } else {
                    nPerPage = 50;
                }
                var nPagesCount = Number(nPages);
                var nListCount = nPagesCount / Number(nPerPage);
                var nListSplitCount = nListCount.toString().split(".");
                if (nListSplitCount.length > 1) {
                    nListCount = Number(nListSplitCount[0]) + 1;
                }
                var nExPages = [];
                for (var l = 0; l < nListCount; l++) {
                    if (l == 0) {
                        var nStrJS = new Object();
                        if (nPagesCount > nPerPage) {
                            nStrJS = { 'start': l + 1, 'mid': nPerPage, 'end': nPagesCount };
                        } else {
                            nStrJS = { 'start': l + 1, 'mid': nPagesCount, 'end': nPagesCount };
                        }
                        nExPages.push(nStrJS);
                    }
                    else {
                        var nStarted = 0;
                        var nExStarted = 0;
                        for (var i = 0; i < nPagesCount; i++) {
                            if (nStarted == nPerPage) {
                                nExStarted += nStarted;
                                var nStrJS = new Object();
                                var nStrMids = nExStarted + nPerPage;
                                if (nPagesCount > nStrMids) {
                                    nStrJS = { 'start': i + 1, 'mid': nStrMids, 'end': nPagesCount };
                                } else {
                                    nStrJS = { 'start': i + 1, 'mid': nPagesCount, 'end': nPagesCount };
                                }
                                nExPages.push(nStrJS);
                                nStarted = 0;
                            }
                            nStarted++;
                        }
                    }
                }
                rtnData = _uniqueArray(nExPages)
            }
            catch (err) {
                log.error({ title: strDebugTitle + ' (getSelectPage) Error', details: JSON.stringify({ error: { code: err.name, message: err.message } }) });
            }
            return rtnData;
        }

        const _uniqueArray = (array) => {
            var flags = [], output = [], l = array.length, i;
            for (i = 0; i < l; i++) {
                if (flags[array[i].start]) continue;
                flags[array[i].start] = true;
                output.push({
                    'start': array[i].start,
                    'mid': array[i].mid,
                    'end': array[i].end
                });
            }
            return output;
        }

        function set_SubListDataValues(objTranRecord, objSublists, nSelePage, nPerPage) {
            try {
                log.debug({ title:'(set_SubListDataValues)', details: 'objTranRecord length : ' + objTranRecord.length + " || nSelePage : " + nSelePage + " || nPerPage : " + nPerPage });
                if (objTranRecord.length > 0) {
                    var nConfigObj = config.load({ type: config.Type.COMPANY_INFORMATION });
                    var nViewUrls = nConfigObj.getValue({ fieldId: 'appurl' });
                    // log.debug({ title:'(set_SubListDataValues)', details: 'nViewUrls : ' + nViewUrls });


                    if (isThereValue(nSelePage)) {
                        var nSelectPageCount = getSelectPage(objTranRecord.length, nPerPage);

                        if (nSelectPageCount.length > 0) {

                            log.debug({ title:'In nSelectPageCount > 0', details: 'nSelectPageCount length : ' + nSelectPageCount.length });

                            if (nSelectPageCount[Number(nSelePage)]) {
                                log.debug({ title:'In nSelectPageCount[Number(nSelePage)]', details: 'nSelePage : ' + nSelePage });
                                var nSrLine = 0;
                                var nResultCount = 0;
                                for (var i = Number(nSelectPageCount[Number(nSelePage)].start) - 1; i < Number(nSelectPageCount[Number(nSelePage)].mid); i++) {
                                    // log.debug({ title:'Inside nSelePage loop', details: 'Processing line i : ' + i });
                                    var nOrderNumberReference = '<a style="color: #255599 !important; text-decoration: none;" href="' + nViewUrls + '/app/accounting/transactions/transaction.nl?id=' + objTranRecord[i].internalId + '&whence=" target="_blank">' + objTranRecord[i].orderNumber + '</a>';
                                    objSublists.setSublistValue({ id: 'custpage_list_internalid', line: nSrLine, value: isNullValue(objTranRecord[i].internalId) });
                                    objSublists.setSublistValue({ id: 'custpage_list_select', line: nSrLine, value: 'F' });
                                    objSublists.setSublistValue({ id: 'custpage_list_transaction_type', line: nSrLine, value: isNullValue(objTranRecord[i].transactionType) });
                                    objSublists.setSublistValue({ id: 'custpage_list_date', line: nSrLine, value: isNullValue(objTranRecord[i].date) });
                                    // objSublists.setSublistValue({ id: 'custpage_list_order_number', line: nSrLine, value: isNullValue(objTranRecord[i].orderNumber) });
                                    objSublists.setSublistValue({ id: 'custpage_list_order_number', line: nSrLine, value: isNullValue(nOrderNumberReference) });
                                    objSublists.setSublistValue({ id: 'custpage_list_customer_project_name', line: nSrLine, value: isNullValue(objTranRecord[i].customerProjectName) });
                                    objSublists.setSublistValue({ id: 'custpage_list_memo', line: nSrLine, value: isNullValue(objTranRecord[i].memo) });
                                    objSublists.setSublistValue({ id: 'custpage_list_currency', line: nSrLine, value: isNullValue(objTranRecord[i].currency) });
                                    objSublists.setSublistValue({ id: 'custpage_list_ship_to', line: nSrLine, value: isNullValue(objTranRecord[i].shipTo) });
                                    objSublists.setSublistValue({ id: 'custpage_list_ship_method', line: nSrLine, value: isNullValue(objTranRecord[i].shipMethod) });
                                    objSublists.setSublistValue({ id: 'custpage_list_linesequencenumber', line: nSrLine, value: isNullValue(objTranRecord[i].linesequencenumber) });
                                    nSrLine++;
                                    nResultCount++;
                                }
                                 objSublists.label = "Select Transactions (" + nResultCount + ")";
                            }
                            else {  
                                var nResultCount = 0;
                                for (var i = 0; i < objTranRecord.length; i++) {
                                    var nOrderNumberReference = '<a style="color: #255599 !important; text-decoration: none;" href="' + nViewUrls + '/app/accounting/transactions/transaction.nl?id=' + objTranRecord[i].internalId + '&whence=" target="_blank">' + objTranRecord[i].orderNumber + '</a>';
                                    objSublists.setSublistValue({ id: 'custpage_list_internalid', line: i, value: isNullValue(objTranRecord[i].internalId) });
                                    objSublists.setSublistValue({ id: 'custpage_list_select', line: i, value: 'F' });
                                    objSublists.setSublistValue({ id: 'custpage_list_transaction_type', line: i, value: isNullValue(objTranRecord[i].transactionType) });
                                    objSublists.setSublistValue({ id: 'custpage_list_date', line: i, value: isNullValue(objTranRecord[i].date) });
                                    // objSublists.setSublistValue({ id: 'custpage_list_order_number', line: i, value: isNullValue(objTranRecord[i].orderNumber) });
                                    objSublists.setSublistValue({ id: 'custpage_list_order_number', line: i, value: isNullValue(nOrderNumberReference) });
                                    objSublists.setSublistValue({ id: 'custpage_list_customer_project_name', line: i, value: isNullValue(objTranRecord[i].customerProjectName) });
                                    objSublists.setSublistValue({ id: 'custpage_list_memo', line: i, value: isNullValue(objTranRecord[i].memo) });
                                    objSublists.setSublistValue({ id: 'custpage_list_currency', line: i, value: isNullValue(objTranRecord[i].currency) });
                                    objSublists.setSublistValue({ id: 'custpage_list_ship_to', line: i, value: isNullValue(objTranRecord[i].shipTo) });
                                    objSublists.setSublistValue({ id: 'custpage_list_ship_method', line: i, value: isNullValue(objTranRecord[i].shipMethod) });   
                                    objSublists.setSublistValue({ id: 'custpage_list_linesequencenumber', line: i, value: isNullValue(objTranRecord[i].linesequencenumber) });
                                    nResultCount++;
                                }
                                objSublists.label = "Select Transactions (" + nResultCount + ")";
                            }
                        }
                    }
                    else{
                        if (objTranRecord.length > 50) {
                            log.debug({ title:'Inside objTranRecord length > 50', details: objTranRecord.length });
                            // log.debug({ title:'(set_SubListDataValues)', details: JSON.stringify(objTranRecord) });
                            var nResultCount = 0;
                            for (var i = 0; i < 50; i++) {
                                // log.debug({ title: 'Inside >50 loop', details: 'Processing line i : '});
                                var nOrderNumberReference = '<a style="color: #255599 !important; text-decoration: none;" href="' + nViewUrls + '/app/accounting/transactions/transaction.nl?id=' + objTranRecord[i].internalId + '&whence=" target="_blank">' + objTranRecord[i].orderNumber + '</a>';
                                objSublists.setSublistValue({ id: 'custpage_list_internalid', line: i, value: isNullValue(objTranRecord[i].internalId) });
                                objSublists.setSublistValue({ id: 'custpage_list_select', line: i, value: 'F' });
                                objSublists.setSublistValue({ id: 'custpage_list_transaction_type', line: i, value: isNullValue(objTranRecord[i].transactionType) });
                                objSublists.setSublistValue({ id: 'custpage_list_date', line: i, value: isNullValue(objTranRecord[i].date) });
                                // objSublists.setSublistValue({ id: 'custpage_list_order_number', line: i, value: isNullValue(objTranRecord[i].orderNumber) });
                                objSublists.setSublistValue({ id: 'custpage_list_order_number', line: i, value: isNullValue(nOrderNumberReference) });
                                objSublists.setSublistValue({ id: 'custpage_list_customer_project_name', line: i, value: isNullValue(objTranRecord[i].customerProjectName) });
                                objSublists.setSublistValue({ id: 'custpage_list_memo', line: i, value: isNullValue(objTranRecord[i].memo) });
                                objSublists.setSublistValue({ id: 'custpage_list_currency', line: i, value: isNullValue(objTranRecord[i].currency) });
                                objSublists.setSublistValue({ id: 'custpage_list_ship_to', line: i, value: isNullValue(objTranRecord[i].shipTo) });
                                objSublists.setSublistValue({ id: 'custpage_list_ship_method', line: i, value: isNullValue(objTranRecord[i].shipMethod) });
                                objSublists.setSublistValue({ id: 'custpage_list_linesequencenumber', line: i, value: isNullValue(objTranRecord[i].linesequencenumber) });

                                nResultCount++;
                            }
                            objSublists.label = "Select Transactions (" + nResultCount + ")";
                        }
                        else {
                            log.debug({ title:'Inside objTranRecord length < 50', details: objTranRecord.length });
                            var nResultCount = 0;
                            for (var i = 0; i < objTranRecord.length; i++) {
                                // log.debug({ title: 'Inside <50 loop', details: 'Processing line i : '});
                                var nOrderNumberReference = '<a style="color: #255599 !important; text-decoration: none;" href="' + nViewUrls + '/app/accounting/transactions/transaction.nl?id=' + objTranRecord[i].internalId + '&whence=" target="_blank">' + objTranRecord[i].orderNumber + '</a>';
                                objSublists.setSublistValue({ id: 'custpage_list_internalid', line: i, value: isNullValue(objTranRecord[i].internalId) });
                                objSublists.setSublistValue({ id: 'custpage_list_select', line: i, value: 'F' });
                                objSublists.setSublistValue({ id: 'custpage_list_transaction_type', line: i, value: isNullValue(objTranRecord[i].transactionType) });
                                objSublists.setSublistValue({ id: 'custpage_list_date', line: i, value: isNullValue(objTranRecord[i].date) });
                                // objSublists.setSublistValue({ id: 'custpage_list_order_number', line: i, value: isNullValue(objTranRecord[i].orderNumber) });
                                objSublists.setSublistValue({ id: 'custpage_list_order_number', line: i, value: isNullValue(nOrderNumberReference) });
                                objSublists.setSublistValue({ id: 'custpage_list_customer_project_name', line: i, value: isNullValue(objTranRecord[i].customerProjectName) });
                                objSublists.setSublistValue({ id: 'custpage_list_memo', line: i, value: isNullValue(objTranRecord[i].memo) });
                                objSublists.setSublistValue({ id: 'custpage_list_currency', line: i, value: isNullValue(objTranRecord[i].currency) });
                                objSublists.setSublistValue({ id: 'custpage_list_ship_to', line: i, value: isNullValue(objTranRecord[i].shipTo) });
                                objSublists.setSublistValue({ id: 'custpage_list_ship_method', line: i, value: isNullValue(objTranRecord[i].shipMethod) });   
                                objSublists.setSublistValue({ id: 'custpage_list_linesequencenumber', line: i, value: isNullValue(objTranRecord[i].linesequencenumber) });
                            }
                            objSublists.label = "Select Transactions (" + nResultCount + ")";
                        }

                    }
                }
            }
            catch (err) {
                log.error({ title: '(set_SubListDataValues) Error', details: JSON.stringify({ error: { code: err.name, message: err.message } }) });
            }
        }

        const runSearchResults = (nSearchObject) => {
            var rtnData = [];
            try {
                var nResultSet = nSearchObject.run();
                var Index = 0;
                do {
                    var nResultSlice = nResultSet.getRange(Index, Index + 1000);
                    for (var rs in nResultSlice) {
                        rtnData.push(nResultSlice[rs]);
                        Index++;
                    }
                } while (nResultSlice.length >= 1000);
            }
            catch (err) {
                log.error({ title:' (runSearchResults) Error', details: JSON.stringify({ error: { code: err.name, message: err.message } }) });
            }
            return rtnData;
        }

        const isNullValue = (value) => {
            if (value == 'null' || value == null || value == '' || value == ' ' || value == undefined || value == 'undefined' || value == 'NaN' || value == NaN) {
                return null;
            }
            else {
                return value;
            }
        }

        const isThereValue = (value) => {
            if (value != 'null' && value != null && value != '' && value != ' ' && value != undefined && value != 'undefined' && value != 'NaN' && value != NaN) {
                return true;
            } else {
                return false;
            }
        }

        return {
            onRequest: onRequest
        };
    }); 